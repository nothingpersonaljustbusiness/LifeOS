export interface DbStatement {
  bind(...args: unknown[]): DbStatement;
  run(): Promise<unknown>;
  all<T>(): Promise<{ results: T[] }>;
  first<T>(): Promise<T | null>;
}
export interface TelegramEnv {
  TG_DB?: { prepare(sql: string): DbStatement };
  TG_BOT_TOKEN?: string;
  TG_READ_TOKEN?: string;
  TG_WEBHOOK_SECRET?: string;
  TG_CHANNEL_IDS?: string;
}
export interface TelegramContext {
  request: Request;
  env: TelegramEnv;
}
export interface TelegramRecord {
  key: string;
  channel: string;
  messageId: number;
  text: string;
  date: string;
  url: string;
  fileId?: string;
}
export function secretMatches(
  actual: string | null,
  expected: string | undefined,
): boolean {
  if (!expected || expected.length < 32 || !actual) return false;
  let diff = actual.length ^ expected.length;
  for (let i = 0; i < expected.length; i++)
    diff |= expected.charCodeAt(i) ^ (actual.charCodeAt(i) || 0);
  return diff === 0;
}
export function readAllowed(request: Request, env: TelegramEnv): boolean {
  return secretMatches(
    request.headers.get('authorization')?.replace(/^Bearer /, '') || null,
    env.TG_READ_TOKEN,
  );
}
export const json = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: {
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
export function parseTelegramUpdate(
  update: unknown,
  channelIds: string,
): { record: TelegramRecord; updateId: number } | null {
  const u = update as {
    update_id: number;
    channel_post?: any;
    edited_channel_post?: any;
  };
  const p = u?.channel_post || u?.edited_channel_post;
  if (
    !Number.isSafeInteger(u?.update_id) ||
    !p ||
    p.chat?.type !== 'channel' ||
    !channelIds
      .split(',')
      .map((s) => s.trim())
      .includes(String(p.chat.id))
  )
    return null;
  if (!Number.isSafeInteger(p.message_id) || !Number.isFinite(p.date))
    return null;
  // Use a modest thumbnail; Telegram's original files stay on Telegram.
  const photos = Array.isArray(p.photo) ? p.photo : [];
  const photo = photos.find((x: any) => x.width >= 500) || photos.at(-1);
  const username =
    typeof p.chat.username === 'string' &&
    /^[a-zA-Z0-9_]+$/.test(p.chat.username)
      ? p.chat.username
      : '';
  const chatId = String(p.chat.id);
  const path = username || 'c/' + chatId.replace(/^-100/, '');
  return {
    updateId: u.update_id,
    record: {
      key: chatId + ':' + p.message_id,
      channel: String(p.chat.title || chatId).slice(0, 200),
      messageId: p.message_id,
      text: String(p.text || p.caption || 'Медиа-публикация').slice(0, 20000),
      date: new Date(p.date * 1000).toISOString(),
      url: `https://t.me/${path}/${p.message_id}`,
      fileId: typeof photo?.file_id === 'string' ? photo.file_id : undefined,
    },
  };
}
