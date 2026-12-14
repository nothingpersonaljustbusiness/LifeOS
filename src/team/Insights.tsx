import { useEffect, useState } from 'react';
import { db, type Profile, type Task } from './client';
import { flowStats, type FlowEvent } from './flow';
interface Note {
  id: string;
  project_id: string;
  author_id: string;
  body: string;
  version: number;
  updated_at: string;
}
export function Notes({
  projectId,
  userId,
  admin,
}: {
  projectId: string;
  userId: string;
  admin: boolean;
}) {
  const [notes, setNotes] = useState<Note[]>([]),
    [draft, setDraft] = useState(''),
    [edit, setEdit] = useState<Note | null>(null),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  async function load() {
    const { data, error } = await db!
      .from('team_notes')
      .select('*')
      .eq('project_id', projectId)
      .order('updated_at', { ascending: false });
    if (error) throw error;
    setNotes(data);
  }
  useEffect(() => {
    void load().catch((e) => setError(e.message));
    const id = setInterval(
      () => void load().catch((e) => setError(e.message)),
      15000,
    );
    return () => clearInterval(id);
  }, [projectId]);
  return (
    <section className="dash-panel tg-notes" aria-label="Заметки проекта">
      <header>
        <h2>Заметки</h2>
        <small>Общие для проекта</small>
      </header>
      {error && (
        <p role="alert" className="team-error">
          {error}
        </p>
      )}
      <div className="tg-note-list">
        {notes.map((n) => (
          <article key={n.id}>
            <p>{n.body}</p>
            {(admin || n.author_id === userId) && (
              <button
                onClick={() => {
                  if (draft && !confirm('Заменить несохранённый текст?'))
                    return;
                  setEdit(n);
                  setDraft(n.body);
                }}
              >
                Изменить
              </button>
            )}
          </article>
        ))}
      </div>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!draft.trim() || busy) return;
          setBusy(true);
          setError('');
          try {
            const q = edit
              ? db!
                  .from('team_notes')
                  .update({ body: draft.trim() })
                  .eq('id', edit.id)
                  .eq('version', edit.version)
              : db!
                  .from('team_notes')
                  .insert({ project_id: projectId, body: draft.trim() });
            const { data, error } = await q.select();
            if (error) throw error;
            if (!data.length)
              throw new Error(
                'Заметка уже изменена. Скопируйте свой текст и откройте её заново.',
              );
            setDraft('');
            setEdit(null);
            await load();
          } catch (e) {
            setError((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <textarea
          aria-label="Текст заметки"
          placeholder="Идея, договорённость, важная ссылка…"
          value={draft}
          maxLength={20000}
          onChange={(e) => setDraft(e.target.value)}
        />
        <div>
          <button disabled={busy || !draft.trim()}>
            {edit ? 'Сохранить заметку' : 'Добавить заметку'}
          </button>
          {edit && (
            <button
              type="button"
              onClick={() => {
                setEdit(null);
                setDraft('');
              }}
            >
              Отмена
            </button>
          )}
        </div>
      </form>
    </section>
  );
}
export function Statistics({
  projectId,
  tasks,
  profiles,
}: {
  projectId: string;
  tasks: Task[];
  profiles: Profile[];
}) {
  const [events, setEvents] = useState<FlowEvent[]>([]),
    [days, setDays] = useState(14),
    [person, setPerson] = useState(''),
    [direction, setDirection] = useState('*'),
    [error, setError] = useState('');
  useEffect(() => {
    let alive = true;
    async function load() {
      const all: FlowEvent[] = [];
      for (let from = 0; ; from += 1000) {
        const { data, error } = await db!
          .from('team_flow_events')
          .select('*')
          .eq('project_id', projectId)
          .gte('at', new Date(Date.now() - 32 * 86400000).toISOString())
          .order('at')
          .order('id')
          .range(from, from + 999);
        if (error) throw error;
        all.push(...data);
        if (data.length < 1000) break;
      }
      if (alive) {
        setEvents(all);
        setError('');
      }
    }
    void load().catch((e) => {
      if (alive) setError(e.message);
    });
    return () => {
      alive = false;
    };
  }, [projectId, tasks]);
  const s = flowStats(events, tasks, days, person, new Date(), direction),
    max = Math.max(1, ...s.bars.flatMap((b) => [b.created, b.completed])),
    duration = (n: number | null) =>
      n === null
        ? 'Нет данных'
        : n < 1
          ? `${(n * 24).toFixed(1)} ч`
          : `${n.toFixed(1)} дн`;
  return (
    <section className="dash-panel tg-stats" aria-label="Статистика проекта">
      <header>
        <h2>Активность · статистика</h2>
        <div>
          <select
            aria-label="Направление в статистике"
            value={direction}
            onChange={(e) => setDirection(e.target.value)}
          >
            <option value="*">Все направления</option>
            <option value="">Без направления</option>
            {Array.from(
              new Set(
                [
                  ...tasks.map((t) => t.direction),
                  ...events.map((e) => e.direction),
                ].filter(Boolean),
              ),
            ).map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
          <select
            aria-label="Сотрудник в статистике"
            value={person}
            onChange={(e) => setPerson(e.target.value)}
          >
            <option value="">Весь проект</option>
            {profiles.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Период статистики"
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
          >
            <option value={7}>7 дней</option>
            <option value={14}>14 дней</option>
            <option value={30}>30 дней</option>
          </select>
        </div>
      </header>
      {error ? (
        <p role="alert">Статистика недоступна: {error}</p>
      ) : (
        <>
          <div className="tg-metrics">
            <div>
              <b>{s.created}</b>
              <span>Создано</span>
              <small>{s.rate.toFixed(1)} в день</small>
            </div>
            <div>
              <b>{s.completed}</b>
              <span>Принято</span>
              <small>Уникальных задач за период</small>
            </div>
            <div>
              <b>{duration(s.cycle)}</b>
              <span>Время выполнения</span>
              <small>Медиана · {s.cycleSamples} задач</small>
            </div>
          </div>
          <div
            className="tg-bars"
            role="img"
            aria-label="График создания и завершения задач по дням"
          >
            {s.bars.map((b) => (
              <div
                key={b.day}
                title={`${b.day}: создано ${b.created}, принято ${b.completed}`}
              >
                <i style={{ height: Math.max(2, (b.created / max) * 65) }} />
                <i style={{ height: Math.max(2, (b.completed / max) * 65) }} />
                <small>{b.day.slice(8)}</small>
              </div>
            ))}
          </div>
          <p className="tg-legend">
            ● Создано <span>● Принято</span>
          </p>
          <p className="tg-stat-line">
            В работе: <b>{s.wip}</b> · Возраст работы: <b>{duration(s.age)}</b>{' '}
            · Дни с новыми задачами: <b>{Math.round(s.regularity)}%</b>
          </p>
          <details>
            <summary>Как считаем</summary>
            <p>
              Создано — автор задачи. Принято — ответственный на момент перехода
              в «Готово», одна задача за период считается один раз. Время
              выполнения — от фактического перехода в работу до приёмки;
              ожидание входит во время. Полное время от создания:{' '}
              {duration(s.lead)}. Возраст — медиана времени текущих начатых
              задач. Дни с новыми задачами / календарные дни периода × 100%.
              Часовой пояс: Москва. Старые неизвестные даты исключены. Это
              показатели потока, а не рейтинг качества сотрудников.
            </p>
            <a
              href="https://github.com/KanbanGuides/KanbanGuides/blob/main/site/content/the-kanban-guide/2025.5/index.md"
              target="_blank"
              rel="noopener noreferrer"
            >
              Источник: The Kanban Guide — Flow Metrics
            </a>
          </details>
        </>
      )}
    </section>
  );
}
