// Cloudflare Pages Function. Only the owner's explicit allowlist may be fetched.
interface Context {
  request: Request;
  env: { RSS_FEEDS?: string };
}
export async function onRequestGet({
  request,
  env,
}: Context): Promise<Response> {
  const url = new URL(request.url).searchParams.get('url') || '';
  const allowed = (env.RSS_FEEDS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (!allowed.includes(url))
    return new Response('Source not allowed', { status: 403 });
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:')
      return new Response('HTTPS required', { status: 400 });
    const upstream = await fetch(url, {
      redirect: 'error',
      signal: AbortSignal.timeout(10000),
      headers: {
        Accept:
          'application/rss+xml, application/atom+xml, application/xml, text/xml',
      },
    });
    if (!upstream.ok || !upstream.body)
      return new Response('Feed unavailable', { status: 502 });
    const reader = upstream.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 2 * 1024 * 1024) {
        await reader.cancel();
        return new Response('Feed too large', { status: 413 });
      }
      chunks.push(value);
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return new Response(bytes, {
      headers: {
        'Content-Type': 'application/xml; charset=utf-8',
        'Cache-Control': 'public, max-age=900',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch {
    return new Response('Feed unavailable', { status: 502 });
  }
}
