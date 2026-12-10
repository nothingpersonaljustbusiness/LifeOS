import {
  json,
  parseTelegramUpdate,
  readAllowed,
  secretMatches,
  type TelegramContext,
} from '../../server/telegram';
export async function onRequestGet({
  request,
  env,
}: TelegramContext): Promise<Response> {
  if (!readAllowed(request, env))
    return json({ error: 'Нет доступа. Проверьте ключ чтения.' }, 401);
  if (!env.TG_DB) return json({ error: 'Подключите базу TG_DB.' }, 503);
  const raw = new URL(request.url).searchParams.get('after') || '0';
  const after = Number(raw);
  if (!Number.isSafeInteger(after) || after < 0)
    return json({ error: 'Некорректный курсор.' }, 400);
  try {
    const { results } = await env.TG_DB.prepare(
      'SELECT seq, payload FROM telegram_posts WHERE seq > ? ORDER BY seq LIMIT 100',
    )
      .bind(after)
      .all<{ seq: number; payload: string }>();
    return json({
      posts: results.map((r) => JSON.parse(r.payload)),
      cursor: results.at(-1)?.seq ?? after,
      hasMore: results.length === 100,
    });
  } catch {
    return json(
      { error: 'Не удалось прочитать посты. Проверьте миграцию TG_DB.' },
      503,
    );
  }
}
export async function onRequestPost({
  request,
  env,
}: TelegramContext): Promise<Response> {
  if (
    !secretMatches(
      request.headers.get('x-telegram-bot-api-secret-token'),
      env.TG_WEBHOOK_SECRET,
    )
  )
    return json({ error: 'Unauthorized' }, 401);
  if (!env.TG_DB || !env.TG_CHANNEL_IDS)
    return json({ error: 'Telegram storage not configured' }, 503);
  try {
    const body = await request.text();
    if (body.length > 256 * 1024) return json({ error: 'Too large' }, 413);
    const parsed = parseTelegramUpdate(JSON.parse(body), env.TG_CHANNEL_IDS);
    if (!parsed) return json({ ok: true });
    // A database sequence tracks arrivals; update_id rejects stale edits of the same post.
    await env.TG_DB.prepare(
      'INSERT INTO telegram_posts (post_key, seq, update_id, payload) VALUES (?, (SELECT COALESCE(MAX(seq), 0) + 1 FROM telegram_posts), ?, ?) ON CONFLICT(post_key) DO UPDATE SET seq=excluded.seq, update_id=excluded.update_id, payload=excluded.payload WHERE excluded.update_id > telegram_posts.update_id',
    )
      .bind(parsed.record.key, parsed.updateId, JSON.stringify(parsed.record))
      .run();
    return json({ ok: true });
  } catch {
    return json({ error: 'Unable to store update' }, 503);
  }
}
