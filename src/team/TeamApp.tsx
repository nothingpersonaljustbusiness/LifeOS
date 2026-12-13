import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { db, stages, type Profile, type Project, type Task } from './client';
import Modal from '../components/Modal';
import '../basic/board.css';
import './team.css';
function fail(error: unknown) {
  return error instanceof Error
    ? error.message
    : typeof error === 'object' && error && 'message' in error
      ? String(error.message)
      : 'Не удалось выполнить запрос';
}
export default function TeamApp() {
  const [session, setSession] = useState<Session | null>(null),
    [ready, setReady] = useState(false),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!db) return;
    db.auth.getSession().then(({ data, error }) => {
      if (error) setError(fail(error));
      setSession(data.session);
      setReady(true);
    });
    const { data } = db.auth.onAuthStateChange((_e, s) => {
      setSession(s);
      setReady(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);
  if (!db)
    return (
      <main className="team-login">
        <h1>LifeOS · Команда</h1>
        <p>
          Подключение ещё не настроено. Добавьте VITE_SUPABASE_URL и
          VITE_SUPABASE_ANON_KEY в Cloudflare Pages и пересоберите приложение.
        </p>
        <a href="/">Локальная версия</a>
      </main>
    );
  if (!ready) return <p className="team-login">Проверяем вход…</p>;
  if (!session)
    return (
      <main className="team-login">
        <h1>LifeOS</h1>
        <p>Рабочее пространство команды</p>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError('');
            const f = new FormData(e.currentTarget);
            try {
              const { error } = await db!.auth.signInWithPassword({
                email: String(f.get('email')),
                password: String(f.get('password')),
              });
              if (error) throw error;
            } catch (e) {
              setError(fail(e));
            } finally {
              setBusy(false);
            }
          }}
        >
          <label>
            Почта
            <input name="email" type="email" autoComplete="username" required />
          </label>
          <label>
            Пароль
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              required
            />
          </label>
          <button disabled={busy}>{busy ? 'Входим…' : 'Войти'}</button>
          {error && <p role="alert">{error}</p>}
          <small>Учётную запись выдаёт руководитель.</small>
        </form>
      </main>
    );
  return <Workspace key={session.user.id} userId={session.user.id} />;
}
function Workspace({ userId }: { userId: string }) {
  const [profiles, setProfiles] = useState<Profile[]>([]),
    [projects, setProjects] = useState<Project[]>([]),
    [tasks, setTasks] = useState<Task[]>([]),
    [members, setMembers] = useState<{ project_id: string; user_id: string }[]>(
      [],
    ),
    [project, setProject] = useState(''),
    [selected, setSelected] = useState<string | null>(null),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [loaded, setLoaded] = useState(false),
    [create, setCreate] = useState(false),
    [assign, setAssign] = useState(false);
  const me = profiles.find((p) => p.id === userId),
    admin = ['owner', 'deputy'].includes(me?.role || '');
  async function load() {
    const results = await Promise.all([
      db!.from('team_profiles').select('*'),
      db!.from('team_projects').select('*').order('title'),
      db!.from('team_tasks').select('*').order('created_at'),
      db!.from('team_members').select('*'),
    ]);
    for (const r of results) if (r.error) throw r.error;
    setProfiles(results[0].data! as Profile[]);
    setProjects(results[1].data! as Project[]);
    setTasks(results[2].data! as Task[]);
    setMembers(results[3].data! as typeof members);
    setLoaded(true);
  }
  useEffect(() => {
    let active = true;
    const refresh = () => {
      if (active)
        void load().catch((e) => {
          if (active) setError(fail(e));
        });
    };
    refresh();
    const id = setInterval(refresh, 15000);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, []);
  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError('');
    try {
      await fn();
      await load();
    } catch (e) {
      setError(fail(e));
    } finally {
      setBusy(false);
    }
  }
  const current = projects.find((p) => p.id === project) || projects[0],
    list = tasks.filter((t) => t.project_id === current?.id),
    task = tasks.find((t) => t.id === selected);
  return (
    <div className="board-app team-app">
      <header className="team-header">
        <b>
          LifeOS <small>Команда</small>
        </b>
        <span>{me?.name}</span>
        <button disabled={busy} onClick={() => void run(load)}>
          Обновить
        </button>
        <button
          onClick={() =>
            void db!.auth.signOut().then(({ error }) => {
              if (error) setError(fail(error));
            })
          }
        >
          Выйти
        </button>
      </header>
      {error && (
        <p className="team-error" role="alert">
          {error}
        </p>
      )}
      <div className="team-layout">
        <aside>
          <h3>Проекты</h3>
          {projects.map((p) => (
            <button
              key={p.id}
              aria-pressed={current?.id === p.id}
              onClick={() => setProject(p.id)}
            >
              {p.title}
            </button>
          ))}
          {admin && <button onClick={() => setCreate(true)}>＋ Проект</button>}
        </aside>
        <main>
          {!loaded ? (
            <p>Загружаем пространство…</p>
          ) : !current ? (
            <p>
              Пока нет доступных проектов. Руководитель создаёт проект и
              добавляет участников.
            </p>
          ) : (
            <>
              <div className="team-title">
                <h1>{current.title}</h1>
                {admin && (
                  <>
                    <button onClick={() => setAssign(true)}>Участники</button>
                    <button
                      disabled={busy}
                      onClick={() =>
                        void run(async () => {
                          const title = prompt('Название задачи');
                          if (!title?.trim()) return;
                          const { data, error } = await db!
                            .from('team_tasks')
                            .insert({
                              project_id: current.id,
                              title: title.trim(),
                            })
                            .select()
                            .single();
                          if (error) throw error;
                          setSelected(data.id);
                        })
                      }
                    >
                      ＋ Задача
                    </button>
                  </>
                )}
              </div>
              <div className="team-columns">
                {Object.entries(stages).map(([key, title]) => (
                  <section key={key}>
                    <h2>
                      {title}{' '}
                      <small>
                        {list.filter((t) => t.status === key).length}
                      </small>
                    </h2>
                    {list
                      .filter((t) => t.status === key)
                      .map((t) => (
                        <button
                          className="team-card"
                          key={t.id}
                          onClick={() => setSelected(t.id)}
                        >
                          <b>{t.title}</b>
                          <span>
                            {profiles.find((p) => p.id === t.owner_id)?.name ||
                              'Не назначен'}
                          </span>
                          {t.due && (
                            <time>
                              {new Date(t.due + 'T12:00:00').toLocaleDateString(
                                'ru-RU',
                              )}
                            </time>
                          )}
                        </button>
                      ))}
                  </section>
                ))}
              </div>
            </>
          )}
        </main>
      </div>
      {create && (
        <Modal title="Новый проект" close={() => setCreate(false)}>
          <form
            className="team-form"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              void run(async () => {
                const { data, error } = await db!
                  .from('team_projects')
                  .insert({
                    title: String(f.get('title')).trim(),
                    description: String(f.get('description')),
                  })
                  .select()
                  .single();
                if (error) throw error;
                setProject(data.id);
                setCreate(false);
                setAssign(true);
              });
            }}
          >
            <label>
              Название
              <input name="title" required maxLength={200} />
            </label>
            <label>
              Описание
              <textarea name="description" />
            </label>
            <button disabled={busy}>Создать</button>
          </form>
        </Modal>
      )}
      {assign && current && (
        <Modal title="Участники проекта" close={() => setAssign(false)}>
          <div className="team-form">
            <p>
              Участники видят задачи и документы проекта. Владелец и заместитель
              видят все проекты.
            </p>
            {profiles.map((p) => (
              <label key={p.id} className="team-check">
                <input
                  type="checkbox"
                  checked={members.some(
                    (m) => m.project_id === current.id && m.user_id === p.id,
                  )}
                  disabled={busy}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    void run(async () => {
                      if (
                        !checked &&
                        list.some(
                          (t) =>
                            t.owner_id === p.id ||
                            t.collaborators.includes(p.id),
                        )
                      )
                        throw new Error(
                          'Сначала переназначьте задачи этого сотрудника.',
                        );
                      const r = checked
                        ? await db!
                            .from('team_members')
                            .insert({ project_id: current.id, user_id: p.id })
                        : await db!
                            .from('team_members')
                            .delete()
                            .eq('project_id', current.id)
                            .eq('user_id', p.id);
                      if (r.error) throw r.error;
                    });
                  }}
                />
                {p.name}
              </label>
            ))}
          </div>
        </Modal>
      )}
      {task && (
        <TaskSheet
          key={task.id}
          task={task}
          people={profiles.filter((p) =>
            members.some(
              (m) => m.project_id === task.project_id && m.user_id === p.id,
            ),
          )}
          profiles={profiles}
          userId={userId}
          admin={admin}
          close={() => setSelected(null)}
          refresh={load}
        />
      )}
    </div>
  );
}
function TaskSheet({
  task,
  people,
  profiles,
  userId,
  admin,
  close,
  refresh,
}: {
  task: Task;
  people: Profile[];
  profiles: Profile[];
  userId: string;
  admin: boolean;
  close: () => void;
  refresh: () => Promise<void>;
}) {
  const [draft, setDraft] = useState(task),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [comments, setComments] = useState<
      {
        id: string;
        author_id: string;
        body: string;
        created_at: string;
        kind: string;
      }[]
    >([]),
    [files, setFiles] = useState<
      { id: string; object_path: string; title: string }[]
    >([]);
  const editable =
    admin || task.owner_id === userId || task.collaborators.includes(userId);
  async function details() {
    const [a, b] = await Promise.all([
      db!
        .from('team_comments')
        .select('*')
        .eq('task_id', task.id)
        .order('created_at'),
      db!
        .from('team_files')
        .select('*')
        .eq('task_id', task.id)
        .order('created_at'),
    ]);
    if (a.error) throw a.error;
    if (b.error) throw b.error;
    setComments(a.data!);
    setFiles(b.data!);
  }
  useEffect(() => {
    void details().catch((e) => setError(fail(e)));
    const id = setInterval(
      () => void details().catch((e) => setError(fail(e))),
      15000,
    );
    return () => clearInterval(id);
  }, []);
  async function act(fn: () => Promise<void>) {
    setBusy(true);
    setError('');
    try {
      await fn();
      await details();
      await refresh();
    } catch (e) {
      setError(fail(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      title="Карточка задачи"
      close={() => {
        if (
          JSON.stringify(draft) !== JSON.stringify(task) &&
          !confirm('Закрыть карточку? Несохранённые изменения будут потеряны.')
        )
          return;
        close();
      }}
    >
      <div className="team-form">
        {error && (
          <p role="alert" className="team-error">
            {error}
          </p>
        )}
        {task.version !== draft.version && (
          <p role="alert">
            Задача изменилась. Скопируйте свой текст, затем{' '}
            <button onClick={() => setDraft(task)}>
              загрузите актуальную версию
            </button>
            .
          </p>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void act(async () => {
              const { id, version, project_id, ...fields } = draft;
              void project_id;
              const { data, error } = await db!
                .from('team_tasks')
                .update(fields)
                .eq('id', id)
                .eq('version', version)
                .select()
                .maybeSingle();
              if (error) throw error;
              if (!data)
                throw new Error(
                  'Задача изменена другим участником. Загрузите актуальную версию.',
                );
              setDraft(data);
            });
          }}
        >
          <fieldset disabled={!editable || busy}>
            <label>
              Название
              <input
                value={draft.title}
                required
                maxLength={500}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              />
            </label>
            <div className="team-fields">
              <label>
                Ответственный
                <select
                  disabled={!admin}
                  value={draft.owner_id || ''}
                  onChange={(e) =>
                    setDraft({ ...draft, owner_id: e.target.value || null })
                  }
                >
                  <option value="">Не назначен</option>
                  {people.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Статус
                <select
                  value={draft.status}
                  onChange={(e) =>
                    setDraft({ ...draft, status: e.target.value })
                  }
                >
                  {Object.entries(stages)
                    .filter(
                      ([s]) => admin || s !== 'done' || task.status === 'done',
                    )
                    .map(([s, n]) => (
                      <option key={s} value={s}>
                        {n}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                Начало
                <input
                  type="date"
                  value={draft.start_date || ''}
                  onChange={(e) =>
                    setDraft({ ...draft, start_date: e.target.value || null })
                  }
                />
              </label>
              <label>
                Дедлайн
                <input
                  type="date"
                  min={draft.start_date || undefined}
                  value={draft.due || ''}
                  onChange={(e) =>
                    setDraft({ ...draft, due: e.target.value || null })
                  }
                />
              </label>
            </div>
            <details>
              <summary>Соисполнители · {draft.collaborators.length}</summary>
              {people.map((p) => (
                <label className="team-check" key={p.id}>
                  <input
                    type="checkbox"
                    disabled={!admin}
                    checked={draft.collaborators.includes(p.id)}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        collaborators: e.target.checked
                          ? [...draft.collaborators, p.id]
                          : draft.collaborators.filter((id) => id !== p.id),
                      })
                    }
                  />
                  {p.name}
                </label>
              ))}
            </details>
            <label>
              Описание
              <textarea
                aria-label="Описание"
                  rows={5}
                value={draft.description}
                onChange={(e) =>
                  setDraft({ ...draft, description: e.target.value })
                }
              />
            </label>
            <button type="submit">{busy ? 'Сохраняем…' : 'Сохранить'}</button>
          </fieldset>
        </form>
        <h3>Файлы и скриншоты</h3>
        {files.map((f) => (
          <button
            key={f.id}
            onClick={() =>
              void act(async () => {
                const { data, error } = await db!.storage
                  .from('team-files')
                  .download(f.object_path);
                if (error) throw error;
                const url = URL.createObjectURL(data);
                const a = document.createElement('a');
                a.href = url;
                a.download = f.title;
                a.click();
                setTimeout(() => URL.revokeObjectURL(url), 1000);
              })
            }
          >
            ↓ {f.title}
          </button>
        ))}
        {editable && (
          <label>
            Прикрепить файл · до 20 МБ
            <input
              type="file"
              disabled={busy}
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (!file) return;
                void act(async () => {
                  if (file.size > 20 * 1024 * 1024)
                    throw new Error('Максимальный размер — 20 МБ.');
                  const path = task.id + '/' + crypto.randomUUID();
                  const { error } = await db!.storage
                    .from('team-files')
                    .upload(path, file);
                  if (error) throw error;
                  const result = await db!
                    .from('team_files')
                    .insert({
                      task_id: task.id,
                      object_path: path,
                      title: file.name,
                    });
                  if (result.error) {
                    await db!.storage.from('team-files').remove([path]);
                    throw result.error;
                  }
                });
              }}
            />
          </label>
        )}
        <h3>Обсуждение и история</h3>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const body = String(new FormData(form).get('body')).trim();
            if (!body) return;
            void act(async () => {
              const { error } = await db!
                .from('team_comments')
                .insert({ task_id: task.id, body });
              if (error) throw error;
              form.reset();
            });
          }}
        >
          <textarea
            name="body"
            placeholder="Комментарий или ссылка на документ"
            aria-label="Комментарий"
            required
            maxLength={10000}
          />
          <button disabled={busy}>Отправить</button>
        </form>
        {comments.map((c) => (
          <article className="team-comment" key={c.id}>
            <small>
              {profiles.find((p) => p.id === c.author_id)?.name} ·{' '}
              {new Date(c.created_at).toLocaleString('ru-RU')}
            </small>
            <p>
              {c.body.split(/(https?:\/\/[^\s]+)/g).map((part, i) =>
                /^https?:\/\//.test(part) ? (
                  <a
                    key={i}
                    href={part}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {part}
                  </a>
                ) : (
                  part
                ),
              )}
            </p>
          </article>
        ))}
      </div>
    </Modal>
  );
}
