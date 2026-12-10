import { test, expect } from '@playwright/test';
import { seed, migrate, changeStage } from '../src/lib/model';
import {
  approvePayroll,
  approveResult,
  employeeBonus,
  payPayroll,
  splitBonus,
  type Result,
} from '../src/lib/business';
import { mergeTelegram } from '../src/lib/telegram';
import { parseTelegramUpdate } from '../server/telegram';
import { onRequestGet, onRequestPost } from '../functions/api/telegram';

const sample = (): Result => ({
  id: 'r',
  title: 'Публикация',
  partner: 'Партнер',
  url: 'https://example.com/post',
  agreement: '1 день',
  publishedOn: '2026-01-31',
  articleIds: [],
  lines: [{ kpiId: 'k', title: 'Размещение', quantity: 1, rateCents: 30000 }],
  contributions: [
    { employeeId: 'smm1', minutes: 120 },
    { employeeId: 'smm2', minutes: 240 },
  ],
  status: 'На проверке',
  submittedAt: '2026-01-31T12:00:00Z',
});
test('money allocation preserves kopecks, validates hours and splits 1:2', () => {
  expect(splitBonus(30000, sample().contributions).map((x) => x.cents)).toEqual(
    [10000, 20000],
  );
  expect(
    splitBonus(100, [
      { employeeId: 'a', minutes: 1 },
      { employeeId: 'b', minutes: 1 },
      { employeeId: 'c', minutes: 1 },
    ]).map((x) => x.cents),
  ).toEqual([34, 33, 33]);
  expect(() => splitBonus(100, [{ employeeId: 'a', minutes: 0 }])).toThrow();
  expect(() =>
    splitBonus(100, [
      { employeeId: 'a', minutes: 1 },
      { employeeId: 'a', minutes: 2 },
    ]),
  ).toThrow();
});
test('acceptance month, immutable payroll snapshot, no duplicate payment', () => {
  let s = seed();
  s.results = [sample()];
  s.employees = s.employees.map((e) =>
    e.id === 'smm1' ? { ...e, salaryCents: 5000000 } : e,
  );
  s = approveResult(s, 'r', '2026-02-02T10:00:00Z');
  expect(employeeBonus(s, 'smm1', '2026-01')).toBe(0);
  expect(employeeBonus(s, 'smm1', '2026-02')).toBe(10000);
  expect(() => approveResult(s, 'r')).toThrow();
  expect(() =>
    approvePayroll(s, 'smm1', '2026-02', '2026-02-28T12:00:00Z'),
  ).toThrow();
  s = approvePayroll(s, 'smm1', '2026-02', '2026-03-01T10:00:00Z');
  const p = s.payrolls[0];
  expect(p.salaryCents + p.bonusCents).toBe(5010000);
  s.employees = s.employees.map((e) => ({ ...e, salaryCents: 9999999 }));
  expect(s.payrolls[0].salaryCents).toBe(5000000);
  expect(() => approvePayroll(s, 'smm1', '2026-02')).toThrow();
  expect(() => payPayroll(s, p.id, '2026-02-28')).toThrow();
  s = payPayroll(s, p.id, '2026-03-02');
  expect(s.payrolls[0].paidAt).toBe('2026-03-02');
  expect(() => payPayroll(s, p.id, '2026-03-03')).toThrow();
});
test('v1 migration keeps tasks and safely adds business data', () => {
  const old = seed();
  const migrated = migrate({
    version: 1,
    projects: old.projects,
    tasks: [
      { ...old.tasks[0], stage: 'В очереди' },
      { ...old.tasks[1], stage: 'На согласовании' },
    ],
    entries: old.entries,
    attachments: [],
    ideas: [],
    sources: [],
  });
  expect(migrated.tasks.map((t) => t.stage)).toEqual([
    'Входящие',
    'На проверке',
  ]);
  expect(migrated.employees).toHaveLength(6);
  expect(migrated.version).toBe(2);
  let s = changeStage(migrated, 't1', 'На проверке');
  expect(s.tasks[0].submittedAt).toBeTruthy();
  expect(s.tasks[0].closedAt).toBeUndefined();
  s = changeStage(s, 't1', 'Готово');
  expect(s.tasks[0].closedAt).toBeTruthy();
});
test('Telegram merge preserves manual links and updates without duplicates', () => {
  const remote = {
    key: '-1001:10',
    channel: 'Канал',
    text: 'Исходный пост',
    date: '2026-12-10T12:00:00Z',
    url: 'https://t.me/channel/10',
  };
  let posts = mergeTelegram([], [remote]);
  posts[0].articleIds = ['article'];
  posts[0].taskId = 'task';
  posts = mergeTelegram(posts, [
    { ...remote, text: 'Обновленный пост' },
    { ...remote, text: 'Обновленный пост' },
  ]);
  expect(posts).toHaveLength(1);
  expect(posts[0].title).toBe('Обновленный пост');
  expect(posts[0].articleIds).toEqual(['article']);
  expect(posts[0].taskId).toBe('task');
});
test('Telegram only accepts configured channel and authenticated webhook', async () => {
  const update = {
    update_id: 101,
    channel_post: {
      message_id: 7,
      date: 1700000000,
      chat: {
        id: -100123,
        type: 'channel',
        title: 'Мой канал',
        username: 'my_channel',
      },
      text: 'Пост',
      photo: [{ width: 600, file_id: 'photo' }],
    },
  };
  expect(parseTelegramUpdate(update, '-100999')).toBeNull();
  expect(parseTelegramUpdate(update, '-100123')?.record.url).toBe(
    'https://t.me/my_channel/7',
  );
  const secret = 'x'.repeat(32);
  let writes = 0;
  let bound: unknown[] = [];
  const db = {
    prepare: () => ({
      bind(...args: unknown[]) {
        bound = args;
        return this;
      },
      async run() {
        writes++;
      },
      async all<T>() {
        return { results: [] as T[] };
      },
      async first<T>() {
        return null as T | null;
      },
    }),
  };
  const env = {
    TG_DB: db,
    TG_WEBHOOK_SECRET: secret,
    TG_READ_TOKEN: 'r'.repeat(32),
    TG_CHANNEL_IDS: '-100123',
  };
  const denied = await onRequestPost({
    request: new Request('https://app/api/telegram', {
      method: 'POST',
      body: JSON.stringify(update),
    }),
    env,
  });
  expect(denied.status).toBe(401);
  expect(writes).toBe(0);
  const accepted = await onRequestPost({
    request: new Request('https://app/api/telegram', {
      method: 'POST',
      headers: { 'x-telegram-bot-api-secret-token': secret },
      body: JSON.stringify(update),
    }),
    env,
  });
  expect(accepted.status).toBe(200);
  expect(writes).toBe(1);
  expect(bound[0]).toBe('-100123:7');
  expect(
    (
      await onRequestGet({
        request: new Request('https://app/api/telegram'),
        env,
      })
    ).status,
  ).toBe(401);
  const readable = await onRequestGet({
    request: new Request('https://app/api/telegram', {
      headers: { authorization: 'Bearer ' + env.TG_READ_TOKEN },
    }),
    env,
  });
  expect(readable.status).toBe(200);
  expect(await readable.json()).toMatchObject({ posts: [], cursor: 0 });
});

test('Telegram storage handles retries and out-of-order delivery after a read cursor', async () => {
  const { DatabaseSync } = await import('node:sqlite');
  const db = new DatabaseSync(':memory:');
  db.exec(
    'CREATE TABLE telegram_posts (post_key TEXT PRIMARY KEY, seq INTEGER NOT NULL, update_id INTEGER NOT NULL, payload TEXT NOT NULL)',
  );
  const adapter = {
    prepare(sql: string) {
      const statement = db.prepare(sql);
      let args: any[] = [];
      return {
        bind(...values: unknown[]) {
          args = values;
          return this;
        },
        async run() {
          return statement.run(...args);
        },
        async all<T>() {
          return { results: statement.all(...args) as T[] };
        },
        async first<T>() {
          return (statement.get(...args) || null) as T | null;
        },
      };
    },
  };
  const env = {
    TG_DB: adapter,
    TG_CHANNEL_IDS: '-100123',
    TG_WEBHOOK_SECRET: 's'.repeat(32),
    TG_READ_TOKEN: 'r'.repeat(32),
  };
  const post = async (updateId: number, messageId: number, text: string) =>
    onRequestPost({
      env,
      request: new Request('https://app/api/telegram', {
        method: 'POST',
        headers: { 'x-telegram-bot-api-secret-token': env.TG_WEBHOOK_SECRET },
        body: JSON.stringify({
          update_id: updateId,
          channel_post: {
            message_id: messageId,
            date: 1700000000,
            chat: { id: -100123, type: 'channel' },
            text,
          },
        }),
      }),
    });
  const read = async (after: number) => {
    const response = await onRequestGet({
      env,
      request: new Request('https://app/api/telegram?after=' + after, {
        headers: { authorization: 'Bearer ' + env.TG_READ_TOKEN },
      }),
    });
    return response.json() as Promise<{
      posts: { text: string }[];
      cursor: number;
    }>;
  };
  expect((await post(102, 2, 'Second')).status).toBe(200);
  const first = await read(0);
  expect(first.posts).toHaveLength(1);
  await post(101, 1, 'Late first');
  const second = await read(first.cursor);
  expect(second.posts[0].text).toBe('Late first');
  await post(103, 1, 'Edited');
  await post(101, 1, 'Stale');
  await post(103, 1, 'Edited');
  const final = await read(second.cursor);
  expect(final.posts).toHaveLength(1);
  expect(final.posts[0].text).toBe('Edited');
  expect((await read(final.cursor)).posts).toHaveLength(0);
  db.close();
});
