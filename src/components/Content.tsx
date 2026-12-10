import { useEffect, useRef, useState } from 'react';
import { CalendarDays, Plus, Rss, RefreshCw, FileText } from 'lucide-react';
import { dateKey, dateLabel, uid, type State } from '../lib/model';
import {
  monthKey,
  readImage,
  safeUrl,
  type Article,
  type Post,
} from '../lib/business';
import { mergeTelegram, type RemotePost } from '../lib/telegram';
import type { Update } from './TaskDetail';
import Modal from './Modal';
import MonthCalendar from './MonthCalendar';

export default function Content({
  state,
  update,
  openTask,
}: {
  state: State;
  update: Update;
  openTask: (id: string) => void;
}) {
  const [tab, setTab] = useState<'posts' | 'articles' | 'telegram'>('posts');
  const [view, setView] = useState<'cards' | 'calendar'>('cards');
  const [month, setMonth] = useState(monthKey());
  const [editor, setEditor] = useState<'post' | 'article' | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [articleId, setArticleId] = useState<string | null>(null);
  const [token, setToken] = useState('');
  const [connectionError, setConnectionError] = useState('');
  const [busy, setBusy] = useState(false);
  const [lastSync, setLastSync] = useState('');
  const [revision, setRevision] = useState(0);
  const updater = useRef(update);
  updater.current = update;
  useEffect(() => {
    if (!token) return;
    let active = true,
      loading = false,
      cursor = 0;
    const controller = new AbortController();
    async function sync() {
      if (loading) return;
      loading = true;
      setBusy(true);
      try {
        const incoming: RemotePost[] = [];
        let next = cursor;
        for (let page = 0; page < 100; page++) {
          const response = await fetch('/api/telegram?after=' + next, {
            headers: { Authorization: 'Bearer ' + token },
            signal: AbortSignal.any([
              controller.signal,
              AbortSignal.timeout(15000),
            ]),
          });
          if (
            !response.headers.get('content-type')?.includes('application/json')
          )
            throw new Error(
              'Для Telegram нужен размещенный Pages API. Инструкция — docs/telegram.md.',
            );
          const data = await response.json();
          if (!response.ok)
            throw new Error(data.error || 'Ошибка Telegram API');
          if (!Array.isArray(data.posts) || !Number.isSafeInteger(data.cursor))
            throw new Error('Некорректный ответ Telegram API');
          incoming.push(...data.posts);
          next = data.cursor;
          if (!data.hasMore) break;
        }
        if (!active) return;
        updater.current((s) => ({
          ...s,
          posts: mergeTelegram(s.posts, incoming),
        }));
        cursor = next;
        setLastSync(new Date().toLocaleTimeString('ru-RU'));
        setConnectionError('');
      } catch (e) {
        if (active) setConnectionError((e as Error).message);
      } finally {
        loading = false;
        if (active) setBusy(false);
      }
    }
    void sync();
    const interval = setInterval(() => void sync(), 60000);
    return () => {
      active = false;
      controller.abort();
      clearInterval(interval);
    };
  }, [token, revision]);
  const post = state.posts.find((p) => p.id === selected);
  const article = state.articles.find((a) => a.id === articleId);
  const posts = [...state.posts].sort((a, b) => b.date.localeCompare(a.date));
  return (
    <>
      <div className="module-header">
        <div>
          <span className="eyebrow">ПУБЛИКАЦИИ И СМЫСЛЫ</span>
          <h2>Контент</h2>
        </div>
        <div className="segmented module-tabs">
          <button
            aria-pressed={tab === 'posts'}
            onClick={() => setTab('posts')}
          >
            Контент-план
          </button>
          <button
            aria-pressed={tab === 'articles'}
            onClick={() => setTab('articles')}
          >
            Статьи
          </button>
          <button
            aria-pressed={tab === 'telegram'}
            onClick={() => setTab('telegram')}
          >
            Telegram
          </button>
        </div>
      </div>
      {tab === 'posts' && (
        <>
          <div className="toolbar">
            <div className="segmented">
              <button
                aria-pressed={view === 'cards'}
                onClick={() => setView('cards')}
              >
                Карточки
              </button>
              <button
                aria-pressed={view === 'calendar'}
                onClick={() => setView('calendar')}
              >
                <CalendarDays size={16} />
                Календарь
              </button>
            </div>
            <button className="primary" onClick={() => setEditor('post')}>
              <Plus size={16} />
              Добавить пост
            </button>
          </div>
          {view === 'calendar' ? (
            <MonthCalendar
              month={month}
              setMonth={setMonth}
              items={posts.map((p) => ({ ...p, subtitle: p.platform }))}
              thumbnail={(id) => {
                const p = posts.find((p) => p.id === id);
                return p?.telegramFileId && token ? (
                  <TelegramImage postKey={p.telegramKey!} token={token} />
                ) : null;
              }}
              open={setSelected}
            />
          ) : (
            <div className="content-grid">
              {posts.map((p) => (
                <button
                  className="panel content-card"
                  key={p.id}
                  onClick={() => setSelected(p.id)}
                >
                  {p.image ? (
                    <img src={p.image} alt="Превью публикации" />
                  ) : p.telegramFileId ? (
                    <TelegramImage postKey={p.telegramKey!} token={token} />
                  ) : (
                    <div className="content-placeholder">
                      <FileText size={30} />
                    </div>
                  )}
                  <div className="content-card-body">
                    <span className="eyebrow">{p.platform}</span>
                    <h3>{p.title}</h3>
                    <p>{p.text.slice(0, 140)}</p>
                    <div className="source-row">
                      <small>
                        {dateLabel(p.date)} · {p.status}
                      </small>
                      <small>{p.articleIds.length} статей</small>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
          {!posts.length && (
            <div className="empty-state">
              <CalendarDays size={35} />
              <h2>Публикации в одном месте</h2>
              <p>
                Добавь ссылку или скриншот вручную либо подключи свой
                Telegram-канал.
              </p>
            </div>
          )}
        </>
      )}
      {tab === 'articles' && (
        <>
          <div className="section-heading">
            <h2>Библиотека статей</h2>
            <button className="primary" onClick={() => setEditor('article')}>
              <Plus size={16} />
              Добавить статью
            </button>
          </div>
          <div className="content-grid">
            {state.articles.map((a) => (
              <button
                className="panel content-card"
                key={a.id}
                onClick={() => setArticleId(a.id)}
              >
                {a.image ? (
                  <img src={a.image} alt="Обложка статьи" />
                ) : (
                  <div className="content-placeholder">
                    <FileText size={30} />
                  </div>
                )}
                <div className="content-card-body">
                  <h3>{a.title}</h3>
                  <p>{a.text.slice(0, 120) || a.url}</p>
                  <small>
                    {
                      state.posts.filter((p) => p.articleIds.includes(a.id))
                        .length
                    }{' '}
                    своих постов ·{' '}
                    {
                      state.results.filter(
                        (r) =>
                          r.articleIds.includes(a.id) &&
                          r.status === 'Подтвержден',
                      ).length
                    }{' '}
                    принятых размещений
                  </small>
                </div>
              </button>
            ))}
          </div>
          {!state.articles.length && (
            <p className="empty-state">
              Сохрани ссылку на статью. При необходимости добавь обложку и
              исходный текст.
            </p>
          )}
        </>
      )}
      {tab === 'telegram' && (
        <section className="panel telegram-setup">
          <span className="empty-icon">
            <Rss size={28} />
          </span>
          <h2>Твой канал внутри LifeOS</h2>
          <p>
            Новые посты и правки приходят через бота. Старые публикации можно
            добавить вручную. Отправки в канал из приложения нет.
          </p>
          <ol>
            <li>Создай бота и добавь его в свой канал.</li>
            <li>
              Подключи Pages Functions и D1 по инструкции{' '}
              <code>docs/telegram.md</code>.
            </li>
            <li>
              Введи ключ чтения, заданный на сервере. Токен бота сюда вводить не
              нужно.
            </li>
          </ol>
          <form
            className="source-form"
            onSubmit={(e) => {
              e.preventDefault();
              const value = String(new FormData(e.currentTarget).get('token'));
              setToken(value);
              setRevision((r) => r + 1);
            }}
          >
            <input
              name="token"
              aria-label="Ключ чтения Telegram"
              type="password"
              autoComplete="off"
              required
              minLength={32}
              placeholder="Ключ чтения TG_READ_TOKEN"
            />
            <button className="primary">Подключить</button>
          </form>
          {token && (
            <div className="button-row spaced">
              <button
                className="secondary"
                disabled={busy}
                onClick={() => setRevision((r) => r + 1)}
              >
                <RefreshCw size={16} />
                {busy ? 'Синхронизация…' : 'Обновить посты'}
              </button>
              <button
                className="text-button"
                onClick={() => {
                  setToken('');
                  setBusy(false);
                  setLastSync('');
                  setConnectionError('');
                }}
              >
                Отключить
              </button>
            </div>
          )}
          {lastSync && (
            <p className="footnote" role="status">
              Последняя синхронизация: {lastSync}
            </p>
          )}
          {connectionError && (
            <p className="notice" role="alert">
              {connectionError}
            </p>
          )}
          <p className="footnote">
            Ключ хранится только в памяти вкладки до перезагрузки. Он дает
            владельцу доступ ко всем постам интеграции. Синхронизация раз в
            минуту, пока открыт раздел «Контент».
          </p>
        </section>
      )}
      {editor && (
        <ContentEditor
          kind={editor}
          state={state}
          close={() => setEditor(null)}
          save={(item) => {
            update((s) =>
              editor === 'article'
                ? { ...s, articles: [...s.articles, item as Article] }
                : { ...s, posts: [...s.posts, item as Post] },
            );
            setEditor(null);
          }}
        />
      )}
      {post && (
        <Modal title="Публикация" close={() => setSelected(null)}>
          <div className="task-detail">
            {post.image ? (
              <img
                className="post-image"
                src={post.image}
                alt="Скриншот поста"
              />
            ) : post.telegramFileId ? (
              <TelegramImage postKey={post.telegramKey!} token={token} />
            ) : null}
            <span className="eyebrow">
              {post.platform} · {dateLabel(post.date)}
            </span>
            <h2 className="spaced">{post.title}</h2>
            <p className="post-text">{post.text}</p>
            {post.url && (
              <a href={post.url} target="_blank" rel="noopener noreferrer">
                Открыть пост ↗
              </a>
            )}
            <form
              className="editor-form no-padding spaced"
              onSubmit={(e) => {
                e.preventDefault();
                const d = new FormData(e.currentTarget);
                update((s) => ({
                  ...s,
                  posts: s.posts.map((p) =>
                    p.id === post.id
                      ? {
                          ...p,
                          articleIds: d.getAll('articles').map(String),
                          taskId: String(d.get('taskId')) || undefined,
                          ...(!p.telegramKey
                            ? {
                                status: d.get('status') as Post['status'],
                                date: String(d.get('date')),
                              }
                            : {}),
                        }
                      : p,
                  ),
                }));
                setSelected(null);
              }}
            >
              {!post.telegramKey && (
                <div className="form-grid">
                  <label>
                    Статус
                    <select name="status" defaultValue={post.status}>
                      <option>Запланирован</option>
                      <option>Опубликован</option>
                    </select>
                  </label>
                  <label>
                    Дата
                    <input
                      name="date"
                      type="date"
                      defaultValue={post.date}
                      required
                    />
                  </label>
                </div>
              )}
              <fieldset>
                <legend>Связанные статьи</legend>
                {state.articles.map((a) => (
                  <label className="check-label" key={a.id}>
                    <input
                      type="checkbox"
                      name="articles"
                      value={a.id}
                      defaultChecked={post.articleIds.includes(a.id)}
                    />
                    {a.title}
                  </label>
                ))}
                {!state.articles.length && (
                  <p className="footnote">
                    Сначала добавь статью в библиотеку.
                  </p>
                )}
              </fieldset>
              <label>
                Задача
                <select name="taskId" defaultValue={post.taskId || ''}>
                  <option value="">Не связана</option>
                  {state.tasks.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                    </option>
                  ))}
                </select>
              </label>
              {post.taskId && (
                <button
                  type="button"
                  className="text-button"
                  onClick={() => {
                    setSelected(null);
                    openTask(post.taskId!);
                  }}
                >
                  Открыть задачу ↗
                </button>
              )}
              <button className="primary">Сохранить связи</button>
            </form>
          </div>
        </Modal>
      )}
      {article && (
        <Modal title="Карточка статьи" close={() => setArticleId(null)}>
          <div className="task-detail">
            {article.image && (
              <img className="post-image" src={article.image} alt="Обложка" />
            )}
            <h2>{article.title}</h2>
            {article.url && (
              <a
                className="text-button spaced"
                href={article.url}
                target="_blank"
                rel="noopener noreferrer"
              >
                Открыть статью ↗
              </a>
            )}
            {article.text && (
              <details className="spaced">
                <summary>Исходный текст</summary>
                <p className="post-text">{article.text}</p>
              </details>
            )}
            <h3>Где мы рассказывали о статье</h3>
            {state.posts
              .filter((p) => p.articleIds.includes(article.id))
              .map((p) => (
                <button
                  className="radar-row"
                  key={p.id}
                  onClick={() => {
                    setArticleId(null);
                    setSelected(p.id);
                  }}
                >
                  <span>
                    <b>{p.title}</b>
                    <small>
                      {p.platform} · {dateLabel(p.date)}
                    </small>
                  </span>
                </button>
              ))}
            <h3>Размещения у партнеров</h3>
            {state.results
              .filter((r) => r.articleIds.includes(article.id))
              .map((r) => (
                <div className="source-row" key={r.id}>
                  <span>
                    {r.partner} · {r.status}
                  </span>
                  {r.url && (
                    <a href={r.url} target="_blank" rel="noopener noreferrer">
                      Публикация ↗
                    </a>
                  )}
                </div>
              ))}
            <p className="footnote">
              Связи добавляются вручную в карточках постов и результатов KPI.
            </p>
          </div>
        </Modal>
      )}
    </>
  );
}
function TelegramImage({ postKey, token }: { postKey: string; token: string }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    setUrl('');
    if (!token) return;
    const controller = new AbortController();
    let objectUrl = '';
    let active = true;
    void fetch('/api/telegram-image?key=' + encodeURIComponent(postKey), {
      headers: { Authorization: 'Bearer ' + token },
      signal: controller.signal,
    })
      .then(async (r) => {
        if (!r.ok || !r.headers.get('content-type')?.startsWith('image/'))
          return;
        const blob = await r.blob();
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      })
      .catch(() => {});
    return () => {
      active = false;
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [postKey, token]);
  return url ? (
    <img className="post-image" src={url} alt="Изображение из Telegram" />
  ) : (
    <div className="content-placeholder">
      <small>
        {token
          ? 'Изображение недоступно или загружается'
          : 'Подключи Telegram для просмотра картинки'}
      </small>
    </div>
  );
}
function ContentEditor({
  kind,
  state,
  save,
  close,
}: {
  kind: 'post' | 'article';
  state: State;
  save: (item: Post | Article) => void;
  close: () => void;
}) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <Modal
      title={kind === 'post' ? 'Новый пост' : 'Новая статья'}
      close={close}
    >
      <form
        className="editor-form"
        onSubmit={async (e) => {
          e.preventDefault();
          const d = new FormData(e.currentTarget);
          setBusy(true);
          try {
            const title = String(d.get('title')).trim();
            if (!title) throw new Error('Укажите название.');
            const url = safeUrl(String(d.get('url')));
            const image = await readImage(d.get('image') as File);
            let text = String(d.get('text'));
            const file = d.get('textFile') as File | null;
            if (file?.size) {
              if (file.size > 500000 || !file.name.match(/\.(txt|md)$/i))
                throw new Error('Текст: .txt или .md до 500 КБ.');
              text = await file.text();
            }
            const common = { id: uid(), title, url, image, text };
            if (kind === 'article') save(common);
            else
              save({
                ...common,
                platform: String(d.get('platform')),
                date: String(d.get('date')),
                status: d.get('status') as Post['status'],
                articleIds: d.getAll('articles').map(String),
              });
          } catch (e) {
            setError((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        {error && (
          <p className="notice" role="alert">
            {error}
          </p>
        )}
        <label>
          Название
          <input name="title" required maxLength={200} />
        </label>
        <label>
          Ссылка
          <input name="url" type="url" placeholder="https://…" />
        </label>
        <label>
          {kind === 'article' ? 'Обложка' : 'Скриншот'}, до 1 МБ
          <input
            type="file"
            name="image"
            accept="image/png,image/jpeg,image/webp"
          />
        </label>
        <label>
          {kind === 'article'
            ? 'Исходный текст (необязательно)'
            : 'Текст / заметка'}
          <textarea name="text" maxLength={100000} />
        </label>
        {kind === 'article' ? (
          <label>
            Или загрузить текст .txt / .md
            <input type="file" name="textFile" accept=".txt,.md" />
          </label>
        ) : (
          <>
            <div className="form-grid">
              <label>
                Площадка
                <select name="platform">
                  {[
                    'Telegram',
                    'ВКонтакте',
                    'TenChat',
                    'LinkedIn',
                    'Дзен',
                    'Другая площадка',
                  ].map((p) => (
                    <option key={p}>{p}</option>
                  ))}
                </select>
              </label>
              <label>
                Дата
                <input
                  name="date"
                  type="date"
                  defaultValue={dateKey()}
                  required
                />
              </label>
            </div>
            <label>
              Статус
              <select name="status">
                <option>Запланирован</option>
                <option>Опубликован</option>
              </select>
            </label>
            <fieldset>
              <legend>Статьи в посте</legend>
              {state.articles.map((a) => (
                <label className="check-label" key={a.id}>
                  <input type="checkbox" name="articles" value={a.id} />
                  {a.title}
                </label>
              ))}
            </fieldset>
          </>
        )}
        <button className="primary" disabled={busy}>
          {busy ? 'Сохранение…' : 'Сохранить'}
        </button>
      </form>
    </Modal>
  );
}
