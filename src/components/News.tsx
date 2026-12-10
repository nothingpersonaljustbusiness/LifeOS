import { useEffect, useState } from 'react';
import { Rss, RefreshCw, ExternalLink, Trash2 } from 'lucide-react';
import { uid, type Source } from '../lib/model';
import { parseFeed, type Article } from '../lib/rss';
import type { Update } from './TaskDetail';
export default function News({
  sources,
  update,
}: {
  sources: Source[];
  update: Update;
}) {
  const [articles, setArticles] = useState<Article[]>([]),
    [errors, setErrors] = useState<string[]>([]),
    [busy, setBusy] = useState(false),
    [revision, setRevision] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    let loading = false;
    async function refresh() {
      if (loading) return;
      loading = true;
      setBusy(true);
      const results = await Promise.all(
        sources.map(async (source) => {
          try {
            const response = await fetch(
              `/api/rss?url=${encodeURIComponent(source.url)}`,
              {
                signal: AbortSignal.any([
                  controller.signal,
                  AbortSignal.timeout(15000),
                ]),
              },
            );
            if (!response.ok)
              throw new Error(
                response.status === 403
                  ? 'Источник нужно разрешить в RSS_FEEDS на сервере.'
                  : 'Не удалось загрузить источник. Проверьте адрес и подключение RSS API.',
              );
            const type = response.headers.get('content-type') || '';
            if (type.includes('text/html'))
              throw new Error(
                'RSS API заработает после подключения Cloudflare Pages Functions.',
              );
            return {
              articles: parseFeed(await response.text(), source.title),
              error: '',
            };
          } catch (e) {
            return {
              articles: [],
              error: `${source.title}: ${e instanceof Error ? e.message : 'Ошибка загрузки'}`,
            };
          }
        }),
      );
      if (active) {
        setArticles(
          [
            ...new Map(
              results.flatMap((r) => r.articles).map((a) => [a.url, a]),
            ).values(),
          ].sort(
            (a, b) => (Date.parse(b.date) || 0) - (Date.parse(a.date) || 0),
          ),
        );
        setErrors(results.map((r) => r.error).filter(Boolean));
        setBusy(false);
      }
      loading = false;
    }
    void refresh();
    const timer = setInterval(() => void refresh(), 15 * 60 * 1000);
    return () => {
      active = false;
      controller.abort();
      clearInterval(timer);
    };
  }, [sources, revision]);
  return (
    <>
      <div className="section-heading">
        <div>
          <h2>Новости по делу</h2>
          <p className="muted">Твои источники. Без алгоритмов и ИИ.</p>
        </div>
        <button
          className="secondary"
          disabled={busy}
          onClick={() => setRevision((r) => r + 1)}
        >
          <RefreshCw size={16} />
          {busy ? 'Обновление…' : 'Обновить'}
        </button>
      </div>
      <section className="panel">
        <h3>
          <Rss size={18} /> RSS-источники
        </h3>
        <form
          className="source-form"
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const data = new FormData(form);
            const url = String(data.get('url')).trim();
            try {
              if (new URL(url).protocol !== 'https:') throw new Error();
              if (sources.some((s) => s.url === url)) {
                setErrors(['Этот источник уже добавлен.']);
                return;
              }
              update((s) => ({
                ...s,
                sources: [
                  ...s.sources,
                  { id: uid(), title: String(data.get('title')).trim(), url },
                ],
              }));
              form.reset();
            } catch {
              setErrors(['Укажите HTTPS-адрес RSS.']);
            }
          }}
        >
          <input
            name="title"
            placeholder="Название источника"
            aria-label="Название источника"
            required
            maxLength={80}
          />
          <input
            type="url"
            name="url"
            placeholder="https://example.com/rss"
            aria-label="Адрес RSS"
            required
          />
          <button className="primary">Добавить</button>
        </form>
        {sources.map((s) => (
          <div className="source-row" key={s.id}>
            <div>
              <b>{s.title}</b>
              <small>{s.url}</small>
            </div>
            <button
              className="icon-button"
              aria-label={`Удалить источник ${s.title}`}
              onClick={() =>
                update((st) => ({
                  ...st,
                  sources: st.sources.filter((x) => x.id !== s.id),
                }))
              }
            >
              <Trash2 size={16} />
            </button>
          </div>
        ))}
        <p className="footnote">
          Обновление каждые 15 минут, пока открыт раздел. После размещения
          разреши адреса в RSS_FEEDS. Фоновый сбор по расписанию — следующий
          этап.
        </p>
      </section>
      {errors.map((e) => (
        <p className="notice" role="status" key={e}>
          {e}
        </p>
      ))}
      {!sources.length && (
        <div className="empty-state">
          <span className="empty-icon">
            <Rss size={32} />
          </span>
          <h2>Меньше шума. Больше полезного.</h2>
          <p>Добавь первый RSS-источник — новости появятся здесь.</p>
        </div>
      )}
      <div className="news-grid">
        {articles.map((a) => (
          <a
            className="panel news-card"
            key={a.id}
            href={a.url}
            target="_blank"
            rel="noopener noreferrer"
          >
            <small>{a.source}</small>
            <h3>{a.title}</h3>
            <span>
              {Number.isNaN(Date.parse(a.date))
                ? ''
                : new Date(a.date).toLocaleDateString('ru-RU')}{' '}
              <ExternalLink size={14} />
            </span>
          </a>
        ))}
      </div>
    </>
  );
}
