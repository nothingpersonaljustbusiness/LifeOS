import { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  FileText,
  Search,
} from 'lucide-react';
import { db, stages, type Task, type Profile } from './client';
import './dashboard.css';
import './telegram.css';
import Chat from './Chat';
import { Notes, Statistics } from './Insights';
const key = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export default function ProjectDashboard({
  tasks,
  profiles,
  openTask,
  projectId,
  userId,
  admin,
}: {
  projectId: string;
  userId: string;
  admin: boolean;
  tasks: Task[];
  profiles: Profile[];
  openTask: (id: string) => void;
}) {
  const [month, setMonth] = useState(
      () => new Date(new Date().getFullYear(), new Date().getMonth(), 1),
    ),
    [day, setDay] = useState(''),
    [search, setSearch] = useState(''),
    [person, setPerson] = useState('');
  const [files, setFiles] = useState<
      { id: string; title: string; task_id: string; object_path: string }[]
    >([]),
    [error, setError] = useState('');
  useEffect(() => {
    let alive = true;
    async function fetch() {
      if (!tasks.length) {
        setFiles([]);

        return;
      }
      const ids = tasks.map((t) => t.id);
      const f = await db!
        .from('team_files')
        .select('*')
        .in('task_id', ids)
        .order('created_at', { ascending: false })
        .limit(100);
      if (!alive) return;
      if (f.error) {
        setError('Не удалось обновить документы. Попробуйте «Обновить».');
        return;
      }
      setError('');
      setFiles(f.data || []);
    }
    void fetch();
    return () => {
      alive = false;
    };
  }, [tasks]);
  const filtered = tasks.filter(
      (t) =>
        (!search || t.title.toLowerCase().includes(search.toLowerCase())) &&
        (!person || t.owner_id === person || t.collaborators.includes(person)),
    ),
    shown = filtered.filter((t) => !day || t.due === day);
  const today = key(new Date()),
    offset = (month.getDay() + 6) % 7,
    count = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate(),
    dates = Array.from(
      { length: Math.ceil((offset + count) / 7) * 7 },
      (_, i) => new Date(month.getFullYear(), month.getMonth(), i - offset + 1),
    );
  const dated = filtered
    .filter(
      (t) =>
        t.due &&
        (day ? t.due === day : t.due.startsWith(key(month).slice(0, 7))),
    )
    .sort((a, b) => a.due!.localeCompare(b.due!));
  return (
    <div className="project-dashboard">
      <div className="dash-tools">
        <label className="dash-search">
          <Search size={15} />
          <input
            aria-label="Поиск задач проекта"
            placeholder="Найти задачу"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <select
          aria-label="Исполнитель проекта"
          value={person}
          onChange={(e) => setPerson(e.target.value)}
        >
          <option value="">Все исполнители</option>
          {profiles.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        {day && <button onClick={() => setDay('')}>Сбросить дату ×</button>}
        <span>{shown.length} задач</span>
      </div>
      <div className="dash-top">
        <section className="dash-board" aria-label="Задачи проекта">
          <div className="team-columns">
            {Object.entries(stages).map(([status, title]) => (
              <section key={status}>
                <h2>
                  <i className={'stage-dot ' + status} />
                  {title}
                  <small>
                    {shown.filter((t) => t.status === status).length}
                  </small>
                </h2>
                <div className="dash-card-list">
                  {shown
                    .filter((t) => t.status === status)
                    .map((t) => (
                      <button
                        className="team-card"
                        key={t.id}
                        onClick={() => openTask(t.id)}
                      >
                        <b>{t.title}</b>
                        <div className="dash-card-meta">
                          <span>
                            {profiles.find((p) => p.id === t.owner_id)?.name ||
                              'Не назначен'}
                          </span>
                          {t.due && (
                            <time
                              className={
                                t.due < today && t.status !== 'done'
                                  ? 'overdue'
                                  : ''
                              }
                            >
                              {new Date(t.due + 'T12:00:00').toLocaleDateString(
                                'ru-RU',
                                { day: 'numeric', month: 'short' },
                              )}
                            </time>
                          )}
                        </div>
                      </button>
                    ))}
                  {!shown.some((t) => t.status === status) && (
                    <p className="dash-empty">Нет задач</p>
                  )}
                </div>
              </section>
            ))}
          </div>
        </section>
        <section
          className="dash-panel dash-calendar"
          aria-label="Календарь проекта"
        >
          <header>
            <h2>
              <CalendarDays size={15} />
              Календарь
            </h2>
            <button
              onClick={() => {
                setMonth(
                  new Date(new Date().getFullYear(), new Date().getMonth(), 1),
                );
                setDay(today);
              }}
            >
              Сегодня
            </button>
          </header>
          <div className="dash-month">
            <button
              aria-label="Предыдущий месяц"
              onClick={() => {
                setMonth(
                  new Date(month.getFullYear(), month.getMonth() - 1, 1),
                );
                setDay('');
              }}
            >
              <ChevronLeft size={16} />
            </button>
            <b>
              {month.toLocaleDateString('ru-RU', {
                month: 'long',
                year: 'numeric',
              })}
            </b>
            <button
              aria-label="Следующий месяц"
              onClick={() => {
                setMonth(
                  new Date(month.getFullYear(), month.getMonth() + 1, 1),
                );
                setDay('');
              }}
            >
              <ChevronRight size={16} />
            </button>
          </div>
          <div className="dash-days">
            {['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map((d) => (
              <small key={d}>{d}</small>
            ))}
            {dates.map((d) => {
              const date = key(d),
                n = filtered.filter((t) => t.due === date).length;
              return (
                <button
                  key={date}
                  aria-label={`${date}, задач: ${n}`}
                  aria-pressed={day === date}
                  className={
                    (d.getMonth() !== month.getMonth() ? 'muted ' : '') +
                    (date === today ? 'today' : '')
                  }
                  onClick={() => setDay(day === date ? '' : date)}
                >
                  {d.getDate()}
                  {n > 0 && <i />}
                </button>
              );
            })}
          </div>
          <div className="dash-agenda">
            <small>
              {day
                ? new Date(day + 'T12:00:00').toLocaleDateString('ru-RU', {
                    day: 'numeric',
                    month: 'long',
                  })
                : 'Сроки в этом месяце'}
            </small>
            {dated.slice(0, 6).map((t) => (
              <button key={t.id} onClick={() => openTask(t.id)}>
                <span>{t.title}</span>
                <time>{t.due!.slice(8)}</time>
              </button>
            ))}
            {!dated.length && (
              <p className="dash-empty">Задач со сроками нет</p>
            )}
          </div>
        </section>
      </div>
      {error && (
        <p role="alert" className="team-error">
          {error}
        </p>
      )}
      <Statistics projectId={projectId} tasks={tasks} profiles={profiles} />
      <div className="dash-bottom">
        <section className="dash-panel" aria-label="Документы проекта">
          <header>
            <h2>
              <FileText size={15} />
              Документы <small>{files.length}</small>
            </h2>
            <small>Вложения задач</small>
          </header>
          <div className="dash-documents">
            {files.map((f) => (
              <div key={f.id}>
                <FileText size={19} />
                <div>
                  <button
                    onClick={async () => {
                      const { data, error } = await db!.storage
                        .from('team-files')
                        .download(f.object_path);
                      if (error) {
                        setError('Не удалось скачать файл. ' + error.message);
                        return;
                      }
                      const url = URL.createObjectURL(data);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = f.title;
                      a.click();
                      setTimeout(() => URL.revokeObjectURL(url), 1000);
                    }}
                  >
                    {f.title}
                  </button>
                  <button
                    className="dash-document-task"
                    onClick={() => openTask(f.task_id)}
                  >
                    {tasks.find((t) => t.id === f.task_id)?.title}
                  </button>
                </div>
              </div>
            ))}
          </div>
          {!files.length && (
            <p className="dash-empty">
              Прикрепите файл или скриншот к задаче — он появится здесь.
            </p>
          )}
        </section>
        <Notes projectId={projectId} userId={userId} admin={admin} />
      </div>
      <Chat
        projectId={projectId}
        userId={userId}
        profiles={profiles}
        tasks={tasks}
        openTask={openTask}
      />
    </div>
  );
}
