import {
  json,
  readAllowed,
  type TelegramContext,
  type TelegramRecord,
} from '../../server/telegram';
export async function onRequestGet({
  request,
  env,
}: TelegramContext): Promise<Response> {
  if (!readAllowed(request, env)) return json({ error: 'Нет доступа' }, 401);
  if (!env.TG_DB || !env.TG_BOT_TOKEN)
    return json({ error: 'Telegram не настроен' }, 503);
  const key = new URL(request.url).searchParams.get('key');
  if (!key) return json({ error: 'Нужен пост' }, 400);
  try {
    const row = await env.TG_DB.prepare(
      'SELECT payload FROM telegram_posts WHERE post_key = ?',
    )
      .bind(key)
      .first<{ payload: string }>();
    const post: TelegramRecord | undefined = row
      ? JSON.parse(row.payload)
      : undefined;
    if (!post?.fileId) return json({ error: 'Нет изображения' }, 404);
    const response = await fetch(
      `https://api.telegram.org/bot${env.TG_BOT_TOKEN}/getFile`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ file_id: post.fileId }),
        signal: AbortSignal.timeout(10000),
      },
    );
    const data = (await response.json()) as {
      ok?: boolean;
      result?: { file_path: string; file_size?: number };
    };
    if (
      !data.ok ||
      !data.result ||
      !/^photos\/[\w.-]+$/.test(data.result.file_path) ||
      (data.result.file_size || 0) > 5 * 1024 * 1024
    )
      return json({ error: 'Изображение недоступно' }, 502);
    const file = await fetch(
      `https://api.telegram.org/file/bot${env.TG_BOT_TOKEN}/${data.result.file_path}`,
      { signal: AbortSignal.timeout(10000), redirect: 'error' },
    );
    if (!file.ok) return json({ error: 'Изображение недоступно' }, 502);
    return new Response(file.body, {
      headers: {
        'Content-Type': 'image/jpeg',
        'Cache-Control': 'private, max-age=300',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch {
    return json({ error: 'Не удалось загрузить изображение' }, 502);
  }
}
