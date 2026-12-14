import { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  FileText,
  Sun,
  Clock3,
  Wallet,
  Folder,
} from 'lucide-react';
import './today.css';
export interface TodayTask {
  id: string;
  projectId: string;
  title: string;
  due?: string | null;
  done: boolean;
  doing: boolean;
  mine: boolean;
}
export interface TodayFile {
  id: string;
  title: string;
  projectId: string;
  open: () => void | Promise<void>;
}
export const todayKey = () =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Moscow' }).format(
    new Date(),
  );
export function ordered(tasks: TodayTask[]) {
  return [...tasks].sort(
    (a, b) =>
      (a.due || '9999').localeCompare(b.due || '9999') ||
      Number(b.doing) - Number(a.doing) ||
      a.id.localeCompare(b.id),
  );
}
export default function Today({
  tasks,
  projects,
  files,
  openTask,
  openProject,
  fileError = '',
  loading = false,
}: {
  tasks: TodayTask[];
  projects: { id: string; title: string }[];
  files: TodayFile[];
  openTask: (id: string) => void;
  openProject: (id: string) => void;
  fileError?: string;
  loading?: boolean;
}) {
  const [day, setDay] = useState(todayKey),
    [error, setError] = useState('');
  useEffect(() => {
    const t = setInterval(() => setDay(todayKey()), 30000);
    return () => clearInterval(t);
  }, []);
  const active = tasks.filter((t) => !t.done),
    mine = ordered(active.filter((t) => t.mine)),
    late = mine.filter((t) => !!t.due && t.due < day),
    top = mine.slice(0, 3);
  const projectName = (id: string) =>
    projects.find((p) => p.id === id)?.title || 'Проект';
  const row = (t: TodayTask, i?: number) => (
    <button className="today-task" key={t.id} onClick={() => openTask(t.id)}>
      <span className="today-number">
        {i === undefined ? <Clock3 size={17} /> : i + 1}
      </span>
      <span>
        <b>{t.title}</b>
        <small>
          {projectName(t.projectId)} ·{' '}
          {t.due
            ? t.due === day
              ? 'Сегодня'
              : new Date(t.due + 'T12:00:00').toLocaleDateString('ru-RU', {
                  day: 'numeric',
                  month: 'short',
                })
            : 'Без срока'}
        </small>
      </span>
      <ArrowUpRight size={16} />
    </button>
  );
  return (
    <div className="today-page">
      <header className="today-heading">
        <span className="today-sun">
          <Sun size={25} />
        </span>
        <div>
          <h1>Сегодня</h1>
          <p>
            {new Date(day + 'T12:00:00').toLocaleDateString('ru-RU', {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
            })}
          </p>
        </div>
        <span className="today-count">{mine.length} открыто</span>
      </header>
      {loading ? (
        <p role="status">Загружаем задачи…</p>
      ) : (
        <>
          <section className="today-focus" aria-label="Три главных дела">
            <header>
              <h2>Главное на день</h2>
              <span>До трёх дел</span>
            </header>
            <p>Ваши задачи: сначала ближайшие сроки, затем работа без срока.</p>
            {top.length ? (
              top.map((t, i) => row(t, i))
            ) : (
              <p>Назначенных вам открытых задач нет.</p>
            )}
          </section>
          <div className="today-grid">
            <section className="today-panel" aria-label="Просроченное">
              <header>
                <h2>Просроченное</h2>
                <span
                  className={late.length ? 'today-badge late' : 'today-badge'}
                >
                  {late.length}
                </span>
              </header>
              {late.slice(0, 3).map((t) => row(t))}
              {!late.length && (
                <p className="today-empty">Нет просроченных задач у вас.</p>
              )}
              {late.length > 3 && (
                <details>
                  <summary>Ещё {late.length - 3}</summary>
                  {late.slice(3).map((t) => row(t))}
                </details>
              )}
            </section>
            <section
              className="today-panel"
              aria-label="Следующие шаги проектов"
            >
              <header>
                <h2>По проектам</h2>
                <Folder size={18} />
              </header>
              <p className="today-hint">
                Предлагаемый шаг — ближайшая открытая задача.
              </p>
              {projects
                .filter((p) => active.some((t) => t.projectId === p.id))
                .map((p) => {
                  const next = ordered(
                    active.filter((t) => t.projectId === p.id),
                  )[0];
                  return (
                    <div className="today-project" key={p.id}>
                      <button onClick={() => openProject(p.id)}>
                        {p.title}
                        <ArrowUpRight size={15} />
                      </button>
                      <button onClick={() => openTask(next.id)}>
                        {next.title}
                        <small>
                          {next.mine ? 'Ваш шаг' : 'Задача команды'}
                        </small>
                      </button>
                    </div>
                  );
                })}
              {!active.length && (
                <p className="today-empty">
                  Все задачи завершены. Можно выбрать новый шаг в проекте.
                </p>
              )}
            </section>
            <section className="today-panel" aria-label="Файлы">
              <header>
                <h2>Файлы и ссылки</h2>
                <FileText size={18} />
              </header>
              {(fileError || error) && <p role="alert">{fileError || error}</p>}
              {files.slice(0, 5).map((f) => (
                <button
                  className="today-file"
                  key={f.id}
                  onClick={() => {
                    setError('');
                    Promise.resolve()
                      .then(f.open)
                      .catch(() =>
                        setError(
                          'Не удалось открыть файл. Попробуйте ещё раз.',
                        ),
                      );
                  }}
                >
                  <span className="today-number">
                    <FileText size={19} />
                  </span>
                  <span>
                    <b>{f.title}</b>
                    <small>{projectName(f.projectId)}</small>
                  </span>
                  <ArrowUpRight size={15} />
                </button>
              ))}
              {!files.length && !fileError && (
                <p className="today-empty">
                  Здесь появятся материалы ваших проектов.
                </p>
              )}
              {files.length > 5 && (
                <details>
                  <summary>Все материалы · {files.length}</summary>
                  {files.slice(5).map((f) => (
                    <button
                      className="today-file"
                      key={f.id}
                      onClick={() => openProject(f.projectId)}
                    >
                      {f.title}
                      <small>{projectName(f.projectId)}</small>
                    </button>
                  ))}
                </details>
              )}
            </section>
            <section
              className="today-panel today-future"
              aria-label="Будущие платежи"
            >
              <header>
                <h2>Ближайшие оплаты</h2>
                <Wallet size={18} />
              </header>
              <span className="today-badge">Позже</span>
              <p>
                Планируемые и оплаченные платежи будут видны отдельно.
                Финансовый учёт пока не подключён.
              </p>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
