import { useEffect, useRef, useState } from 'react';
import { Send, MessageCircle, X } from 'lucide-react';
import { db, type Profile, type Task } from './client';
export interface Message {
  id: string;
  project_id: string;
  task_id: string | null;
  author_id: string;
  body: string;
  created_at: string;
  kind: string;
}
export default function Chat({
  projectId,
  taskId,
  profiles,
  tasks,
  userId,
  openTask,
}: {
  projectId: string;
  taskId?: string;
  profiles: Profile[];
  tasks: Task[];
  userId: string;
  openTask?: (id: string) => void;
}) {
  const [messages, setMessages] = useState<Message[]>([]),
    [body, setBody] = useState(''),
    [target, setTarget] = useState<string | null>(taskId || null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [more, setMore] = useState(false);
  const list = useRef<HTMLDivElement>(null),
    bottom = useRef(true),
    loaded = useRef(false);
  async function fetchMessages(older = false) {
    let q = db!
      .from('team_comments')
      .select('*')
      .eq('project_id', projectId)
      .eq('kind', 'comment')
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .limit(100);
    if (taskId) q = q.eq('task_id', taskId);
    if (older && messages[0]) {
      const m = messages[0];
      q = q.or(
        `created_at.lt.${m.created_at},and(created_at.eq.${m.created_at},id.lt.${m.id})`,
      );
    }
    const { data, error } = await q;
    if (error) throw error;
    setMessages((old) =>
      Array.from(
        new Map(
          [...old, ...(data as Message[])].map((m) => [m.id, m]),
        ).values(),
      ).sort(
        (a, b) =>
          a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id),
      ),
    );
    if (older || !loaded.current) setMore(data.length === 100);
    loaded.current = true;
  }
  useEffect(() => {
    let active = true;
    const refresh = () => {
      if (active) void fetchMessages().catch((e) => setError(e.message));
    };
    refresh();
    const id = setInterval(refresh, 5000);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, [projectId, taskId]);
  useEffect(() => {
    if (bottom.current && list.current)
      list.current.scrollTop = list.current.scrollHeight;
  }, [messages]);
  return (
    <section
      className="tg-chat"
      aria-label={taskId ? 'Чат задачи' : 'Общий чат проекта'}
    >
      <header>
        <MessageCircle size={17} />
        <div>
          <h2>{taskId ? 'Чат задачи' : 'Общий чат'}</h2>
          <small>
            {taskId
              ? 'Обсуждение результата'
              : 'Сообщения проекта и задач · обновление каждые 5 секунд'}
          </small>
        </div>
      </header>
      <div
        ref={list}
        className="tg-messages"
        onScroll={() => {
          const e = list.current!;
          bottom.current = e.scrollHeight - e.scrollTop - e.clientHeight < 60;
        }}
      >
        {more && (
          <button
            className="tg-older"
            onClick={() =>
              void fetchMessages(true).catch((e) => setError(e.message))
            }
          >
            Загрузить предыдущие
          </button>
        )}
        {messages.map((m, i) => (
          <div key={m.id}>
            {(!i ||
              m.created_at.slice(0, 10) !==
                messages[i - 1].created_at.slice(0, 10)) && (
              <div className="tg-date">
                {new Date(m.created_at).toLocaleDateString('ru-RU', {
                  day: 'numeric',
                  month: 'long',
                })}
              </div>
            )}
            <article
              className={'tg-bubble ' + (m.author_id === userId ? 'mine' : '')}
            >
              <b>
                {profiles.find((p) => p.id === m.author_id)?.name || 'Участник'}
              </b>
              {!taskId && m.task_id && (
                <button
                  className="tg-source"
                  onClick={() => openTask?.(m.task_id!)}
                >
                  Из задачи ·{' '}
                  {tasks.find((t) => t.id === m.task_id)?.title || 'Задача'}
                </button>
              )}
              <p>
                {m.body.split(/(https?:\/\/[^\s]+)/g).map((p, j) =>
                  /^https?:\/\//.test(p) ? (
                    <a
                      key={j}
                      href={p}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {p}
                    </a>
                  ) : (
                    p
                  ),
                )}
              </p>
              <footer>
                {!taskId && m.task_id && (
                  <button onClick={() => setTarget(m.task_id)}>
                    Ответить в задачу
                  </button>
                )}
                <time>
                  {new Date(m.created_at).toLocaleTimeString('ru-RU', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </time>
              </footer>
            </article>
          </div>
        ))}
        {!messages.length && (
          <p className="tg-empty">
            Начните обсуждение — сообщение увидят участники проекта.
          </p>
        )}
      </div>
      {error && (
        <p role="alert" className="team-error">
          {error}
        </p>
      )}
      {!taskId && target && (
        <div className="tg-reply">
          Ответ в задачу: {tasks.find((t) => t.id === target)?.title}
          <button
            aria-label="Отменить ответ в задачу"
            onClick={() => setTarget(null)}
          >
            <X size={14} />
          </button>
        </div>
      )}
      <form
        className="tg-compose"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!body.trim() || busy) return;
          setBusy(true);
          setError('');
          try {
            const { error } = await db!
              .from('team_comments')
              .insert({
                project_id: projectId,
                task_id: target,
                body: body.trim(),
              });
            if (error) throw error;
            setBody('');
            bottom.current = true;
            await fetchMessages();
          } catch (e) {
            setError((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <textarea
          aria-label="Сообщение"
          placeholder="Написать сообщение…"
          rows={1}
          maxLength={10000}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
              e.preventDefault();
              e.currentTarget.form?.requestSubmit();
            }
          }}
        />
        <button
          aria-label="Отправить сообщение"
          disabled={busy || !body.trim()}
        >
          <Send size={18} />
        </button>
      </form>
    </section>
  );
}
