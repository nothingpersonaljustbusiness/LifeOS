import Team from './components/Team';
import Content from './components/Content';
import MonthCalendar from './components/MonthCalendar';
import Analytics from './components/Analytics';
import { monthKey } from './lib/business';
import { useState, type FormEvent } from 'react';
import {
  LayoutDashboard,
  CheckSquare,
  FolderKanban,
  Newspaper,
  Layers,
  Settings,
  Plus,
  Search,
  ArrowUpRight,
  ArrowRight,
  Check,
  ChevronRight,
  Clock3,
  MessageCircle,
  CalendarDays,
  Download,
  Sparkles,
  Circle,
  Activity,
  List,
  Columns3,
} from 'lucide-react';
import { useWorkspace, download } from './lib/storage';
import {
  stages,
  uid,
  now,
  dateKey,
  dateLabel,
  overdue,
  changeStage,
  type Task,
  type Project,
} from './lib/model';
import Modal from './components/Modal';
import TaskDetail from './components/TaskDetail';
import News from './components/News';

const nav = [
  { id: 'dashboard', label: 'Дашборд', icon: LayoutDashboard },
  { id: 'tasks', label: 'Задачи', icon: CheckSquare },
  { id: 'projects', label: 'Проекты', icon: FolderKanban },
  { id: 'news', label: 'Новости', icon: Newspaper },
  { id: 'feed', label: 'Лента', icon: Layers },
  { id: 'settings', label: 'Настройки', icon: Settings },
] as const;
type Page = (typeof nav)[number]['id'] | 'team' | 'content';
export default function App() {
  const { state, update, error, backup } = useWorkspace();
  const [page, setPage] = useState<Page>('dashboard'),
    [search, setSearch] = useState(''),
    [projectFilter, setProjectFilter] = useState(''),
    [ownerFilter, setOwnerFilter] = useState(''),
    [mode, setMode] = useState<'board' | 'list' | 'table' | 'calendar'>(
      'board',
    ),
    [feedTab, setFeedTab] = useState<'feed' | 'backlog'>('feed');
  const [selected, setSelected] = useState<string | null>(null),
    [creating, setCreating] = useState<'task' | 'project' | null>(null),
    [ideaId, setIdeaId] = useState<string | null>(null);
  const [calendarMonth, setCalendarMonth] = useState(monthKey());
  const task = state.tasks.find((t) => t.id === selected);
  const open = state.tasks.filter((t) => t.stage !== 'Готово'),
    done = state.tasks.filter((t) => t.stage === 'Готово'),
    late = open.filter(overdue);
  const filtered = state.tasks.filter(
    (t) =>
      (!projectFilter || t.projectId === projectFilter) &&
      (!ownerFilter || t.owner === ownerFilter) &&
      (!search ||
        `${t.title} ${t.description} ${t.owner} ${t.tags?.join(' ') || ''}`
          .toLowerCase()
          .includes(search.toLowerCase())),
  );
  function navigate(next: Page) {
    setPage(next);
    setSearch('');
    setProjectFilter('');
    setOwnerFilter('');
  }
  function projectTasks(id: string) {
    setProjectFilter(id);
    setPage('tasks');
    setSearch('');
  }
  function createTask(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const title = String(data.get('title')).trim();
    if (!title) return;
    const id = uid();
    const newTask: Task = {
      id,
      title,
      description: String(data.get('description') || ''),
      projectId: String(data.get('projectId')),
      owner:
        state.employees.find((e) => e.id === String(data.get('owner')))?.name ||
        '',
      ownerId: String(data.get('owner')) || undefined,
      due: String(data.get('due') || ''),
      priority: data.get('priority') as Task['priority'],
      stage: 'Входящие',
      createdAt: now(),
    };
    update((s) => ({
      ...s,
      tasks: [...s.tasks, newTask],
      entries: [
        ...s.entries,
        {
          id: uid(),
          taskId: id,
          text: ideaId ? 'Создана задача из бэклога' : 'Создана задача',
          at: now(),
          kind: 'event',
        },
      ],
      ideas: s.ideas.map((i) => (i.id === ideaId ? { ...i, taskId: id } : i)),
    }));
    setCreating(null);
    setIdeaId(null);
    setSelected(id);
  }
  function createProject(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const title = String(data.get('title')).trim();
    if (!title) return;
    const p: Project = {
      id: uid(),
      title,
      description: String(data.get('description')),
      color: String(data.get('color')),
      parentId: String(data.get('parentId')) || undefined,
    };
    update((s) => ({ ...s, projects: [...s.projects, p] }));
    setCreating(null);
  }
  function csv() {
    const columns = [
      'ID',
      'Задача',
      'Проект',
      'Родительская задача',
      'Ответственный',
      'Статус',
      'Дедлайн',
      'Создана',
      'Принята',
      'Сдана на проверку',
      'Метки',
    ];
    const rows = filtered.map((t) => [
      t.id,
      t.title,
      state.projects.find((p) => p.id === t.projectId)?.title || '',
      t.parentId || '',
      t.owner,
      t.stage,
      t.due,
      t.createdAt,
      t.closedAt || '',
      t.submittedAt || '',
      t.tags?.join(', ') || '',
    ]);
    const escape = (v: string) =>
      '"' + (/^[=+@\-\t\r]/.test(v) ? "'" : '') + v.replaceAll('"', '""') + '"';
    download(
      'lifeos-tasks.csv',
      '\uFEFF' +
        [columns, ...rows].map((r) => r.map(escape).join(';')).join('\r\n'),
      'text/csv;charset=utf-8',
    );
  }
  function TaskCard({ t, compact = false }: { t: Task; compact?: boolean }) {
    const project = state.projects.find((p) => p.id === t.projectId);
    return (
      <button
        className={'task-card ' + (compact ? 'compact' : '')}
        onClick={() => setSelected(t.id)}
        draggable={!compact}
        onDragStart={(e) => e.dataTransfer.setData('text/plain', t.id)}
      >
        <div className="card-top">
          <span className="project-label">
            <i style={{ background: project?.color }} />
            {project?.title}
          </span>
          {t.priority === 'Высокий' && (
            <span className="priority">Приоритет</span>
          )}
        </div>
        <h3>
          {t.parentId && <span className="muted">↳ </span>}
          {t.title}
        </h3>
        <div className="card-bottom">
          <span className={overdue(t) ? 'late' : ''}>
            <CalendarDays size={13} />
            {dateLabel(t.due)}
          </span>
          <span className="card-right">
            {state.entries.some(
              (e) => e.taskId === t.id && e.kind === 'comment',
            ) && <MessageCircle size={14} />}
            <span className="avatar small">{t.owner?.slice(0, 2) || '—'}</span>
          </span>
        </div>
      </button>
    );
  }
  function ProjectCard({ p }: { p: Project }) {
    const tasks = state.tasks.filter((t) => t.projectId === p.id),
      count = tasks.filter((t) => t.stage === 'Готово').length,
      progress = tasks.length ? Math.round((count / tasks.length) * 100) : 0;
    return (
      <button className="project-card" onClick={() => projectTasks(p.id)}>
        <div className="project-card-top">
          <span
            className="project-icon"
            style={{ background: p.color + '15', color: p.color }}
          >
            <FolderKanban size={23} />
          </span>
          <ArrowUpRight size={18} className="muted" />
        </div>
        <h3>{p.title}</h3>
        <p>{p.description || 'Новый проект'}</p>
        {p.parentId && (
          <small>
            ↳ {state.projects.find((x) => x.id === p.parentId)?.title}
          </small>
        )}
        <div className="progress-label">
          <span>
            {count} из {tasks.length} задач
          </span>
          <b>{progress}%</b>
        </div>
        <div className="progress">
          <span style={{ width: progress + '%', background: p.color }} />
        </div>
      </button>
    );
  }
  const activity = [...state.entries].reverse();
  return (
    <div className="app-shell">
      <header className="topbar">
        <button className="brand" onClick={() => navigate('dashboard')}>
          <span className="brand-mark">
            <Layers size={21} />
          </span>
          Life<span>OS</span>
        </button>
        <span className="workspace-name">
          Личное пространство <ChevronRight size={12} />
        </span>
        <div className="topbar-right">
          <span className="local-status">
            <i />
            Локальная версия
          </span>
          <span className="avatar" title="Локальный пользователь">
            Я
          </span>
        </div>
      </header>
      <main>
        {error && (
          <div className="notice" role="alert">
            {error}
          </div>
        )}
        <div className="page-heading">
          <div>
            <span className="eyebrow">МОЁ ПРОСТРАНСТВО</span>
            <h1>
              {page === 'dashboard'
                ? 'Всё под рукой.'
                : page === 'team'
                  ? 'Команда и KPI'
                  : page === 'content'
                    ? 'Контент и статьи'
                    : nav.find((n) => n.id === page)?.label}
            </h1>
            <p className="subtitle">
              {
                {
                  dashboard:
                    'Ясная картина. Спокойный фокус. Твои проекты в движении.',
                  tasks: 'От первой идеи до готового результата.',
                  projects: 'Большие планы складываются из небольших шагов.',
                  news: 'Всё важное из источников, которые выбираешь ты.',
                  feed: 'Контекст работы и место для будущих идей.',
                  settings: 'Твоё пространство — твои правила.',
                  team: 'Цели, результаты и прозрачный расчет.',
                  content: 'Все публикации и связи между ними.',
                }[page]
              }
            </p>
          </div>
          {!['news', 'settings', 'feed', 'team', 'content'].includes(page) && (
            <button
              className="primary"
              onClick={() => {
                setIdeaId(null);
                setCreating(page === 'projects' ? 'project' : 'task');
              }}
            >
              <Plus size={17} />
              {page === 'projects' ? 'Новый проект' : 'Новая задача'}
            </button>
          )}
        </div>
        <div className="module-links">
          <button
            className={page === 'team' ? 'active' : ''}
            onClick={() => navigate('team')}
          >
            Команда и KPI <ArrowUpRight size={14} />
          </button>
          <button
            className={page === 'content' ? 'active' : ''}
            onClick={() => navigate('content')}
          >
            Контент и Telegram <ArrowUpRight size={14} />
          </button>
        </div>
        {page === 'team' && (
          <Team state={state} update={update} openTask={setSelected} />
        )}
        {page === 'content' && (
          <Content state={state} update={update} openTask={setSelected} />
        )}
        {page === 'dashboard' && (
          <>
            <section className="welcome-banner">
              <div>
                <span className="pill">
                  <Sparkles size={13} /> МЕСТО ДЛЯ ВАЖНОГО
                </span>
                <h2>
                  Меньше переключений.
                  <br />
                  Больше движения.
                </h2>
                <p>Проекты, люди и идеи — в одном пространстве.</p>
                <button onClick={() => navigate('tasks')}>
                  Перейти к задачам <ArrowRight size={16} />
                </button>
              </div>
              <div className="orbit-art" aria-hidden="true">
                <div className="orbit orbit-one" />
                <div className="orbit orbit-two" />
                <div className="orbit orbit-three" />
                <div className="orbit-center">
                  <Layers size={42} strokeWidth={1.3} />
                </div>
                <span className="orbit-badge badge-a">
                  <Check size={20} />
                </span>
                <span className="orbit-badge badge-b">
                  <FolderKanban size={22} />
                </span>
                <span className="orbit-badge badge-c">
                  <Sparkles size={20} />
                </span>
              </div>
            </section>
            <div className="metrics">
              {[
                {
                  label: 'Открытые задачи',
                  value: open.length,
                  icon: CheckSquare,
                  hint: 'Есть куда двигаться',
                  tone: 'blue',
                },
                {
                  label: 'В работе',
                  value: open.filter((t) => t.stage === 'В работе').length,
                  icon: Activity,
                  hint: 'В центре внимания',
                  tone: 'purple',
                },
                {
                  label: 'Завершено',
                  value: done.length,
                  icon: Check,
                  hint: 'Шаги к результату',
                  tone: 'green',
                },
                {
                  label: 'Просрочено',
                  value: late.length,
                  icon: Clock3,
                  hint: late.length ? 'Требуют внимания' : 'Всё идет по плану',
                  tone: 'orange',
                },
              ].map((m) => (
                <div className="metric" key={m.label}>
                  <span className={'metric-icon ' + m.tone}>
                    <m.icon size={18} />
                  </span>
                  <span className="metric-label">{m.label}</span>
                  <strong>{m.value}</strong>
                  <small>{m.hint}</small>
                </div>
              ))}
            </div>
            <div className="section-heading">
              <h2>
                Твои проекты{' '}
                <span className="count">{state.projects.length}</span>
              </h2>
              <button
                className="text-button"
                onClick={() => navigate('projects')}
              >
                Все проекты <ArrowRight size={15} />
              </button>
            </div>
            <div className="project-grid">
              {state.projects.slice(0, 3).map((p) => (
                <ProjectCard key={p.id} p={p} />
              ))}
            </div>
            <div className="dashboard-bottom">
              <section className="panel">
                <div className="section-heading">
                  <h2>На радаре</h2>
                  <span className="muted tiny">БЛИЖАЙШИЕ СРОКИ</span>
                </div>
                {[...open]
                  .sort((a, b) =>
                    (a.due || '9999').localeCompare(b.due || '9999'),
                  )
                  .slice(0, 4)
                  .map((t) => (
                    <button
                      className="radar-row"
                      key={t.id}
                      onClick={() => setSelected(t.id)}
                    >
                      <span
                        className={
                          'status-ring status-' + stages.indexOf(t.stage)
                        }
                      />
                      <span>
                        <b>{t.title}</b>
                        <small>
                          {
                            state.projects.find((p) => p.id === t.projectId)
                              ?.title
                          }
                        </small>
                      </span>
                      <time className={overdue(t) ? 'late' : ''}>
                        {dateLabel(t.due)}
                      </time>
                    </button>
                  ))}
                {!open.length && (
                  <p className="muted">
                    Все задачи завершены. Отличная работа.
                  </p>
                )}
              </section>
              <section className="panel">
                <div className="section-heading">
                  <h2>Последние события</h2>
                  <button
                    className="text-button"
                    aria-label="Открыть ленту"
                    onClick={() => navigate('feed')}
                  >
                    <ArrowUpRight size={18} />
                  </button>
                </div>
                {activity.slice(0, 3).map((e) => (
                  <button
                    key={e.id}
                    className="activity-mini"
                    onClick={() => setSelected(e.taskId)}
                  >
                    <span className="avatar small">Я</span>
                    <span>
                      <b>
                        {e.kind === 'comment' ? 'Новый комментарий' : e.text}
                      </b>
                      <small>
                        {state.tasks.find((t) => t.id === e.taskId)?.title}
                      </small>
                    </span>
                  </button>
                ))}
              </section>
            </div>
            <Analytics state={state} />
          </>
        )}
        {page === 'tasks' && (
          <>
            <div className="toolbar">
              <label className="search">
                <Search size={17} />
                <input
                  placeholder="Поиск задач"
                  aria-label="Поиск задач"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </label>
              <select
                aria-label="Фильтр проектов"
                value={projectFilter}
                onChange={(e) => setProjectFilter(e.target.value)}
              >
                <option value="">Все проекты</option>
                {state.projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
              <select
                aria-label="Фильтр ответственных"
                value={ownerFilter}
                onChange={(e) => setOwnerFilter(e.target.value)}
              >
                <option value="">Все ответственные</option>
                {[
                  ...new Set(state.tasks.map((t) => t.owner).filter(Boolean)),
                ].map((o) => (
                  <option key={o}>{o}</option>
                ))}
              </select>
              <div className="segmented">
                <button
                  aria-label="Доска"
                  aria-pressed={mode === 'board'}
                  onClick={() => setMode('board')}
                >
                  <Columns3 size={17} />
                </button>
                <button
                  aria-label="Список"
                  aria-pressed={mode === 'list'}
                  onClick={() => setMode('list')}
                >
                  <List size={17} />
                </button>
                <button
                  aria-label="Таблица"
                  aria-pressed={mode === 'table'}
                  onClick={() => setMode('table')}
                >
                  Таблица
                </button>
                <button
                  aria-label="Календарь задач"
                  aria-pressed={mode === 'calendar'}
                  onClick={() => setMode('calendar')}
                >
                  <CalendarDays size={17} />
                </button>
              </div>
              <button
                className="icon-button"
                aria-label="Экспорт задач CSV"
                title="Экспорт CSV"
                onClick={csv}
              >
                <Download size={18} />
              </button>
            </div>
            {mode === 'calendar' && (
              <>
                <MonthCalendar
                  month={calendarMonth}
                  setMonth={setCalendarMonth}
                  items={filtered
                    .filter((t) => t.due)
                    .map((t) => ({
                      id: t.id,
                      title: t.title,
                      date: t.due,
                      subtitle: t.owner + ' · ' + t.stage,
                    }))}
                  open={setSelected}
                />
                <p className="footnote">
                  Задачи без срока: {filtered.filter((t) => !t.due).length}. Они
                  остаются в таблице и на доске.
                </p>
              </>
            )}
            {mode === 'table' && (
              <div className="panel table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Задача</th>
                      <th>Ответственный</th>
                      <th>Статус</th>
                      <th>Срок</th>
                      <th>Метки</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((t) => (
                      <tr key={t.id}>
                        <td>
                          <button
                            className="text-button"
                            onClick={() => setSelected(t.id)}
                          >
                            {t.title}
                          </button>
                        </td>
                        <td>{t.owner || '—'}</td>
                        <td>{t.stage}</td>
                        <td>{dateLabel(t.due)}</td>
                        <td>{t.tags?.join(', ') || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {(mode === 'board' || mode === 'list') && (
              <div className={mode === 'board' ? 'kanban' : 'task-list'}>
                {stages.map((stage, i) => (
                  <section
                    className="kanban-column"
                    key={stage}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      const id = e.dataTransfer.getData('text/plain');
                      update((s) => changeStage(s, id, stage));
                    }}
                  >
                    <div className="column-heading">
                      <span className={'status-ring status-' + i} />
                      <h2>{stage}</h2>
                      <span className="count">
                        {filtered.filter((t) => t.stage === stage).length}
                      </span>
                    </div>
                    {filtered
                      .filter((t) => t.stage === stage)
                      .map((t) => (
                        <TaskCard key={t.id} t={t} compact={mode === 'list'} />
                      ))}
                    {!filtered.some((t) => t.stage === stage) && (
                      <div className="column-empty">Пока нет задач</div>
                    )}
                  </section>
                ))}
              </div>
            )}
          </>
        )}
        {page === 'projects' && (
          <>
            <div className="project-grid">
              {state.projects.map((p) => (
                <ProjectCard key={p.id} p={p} />
              ))}
              <button
                className="new-project"
                onClick={() => setCreating('project')}
              >
                <Plus size={24} />
                <span>Место для нового проекта</span>
              </button>
            </div>
            <section className="panel spaced">
              <h2>Участники проектов</h2>
              <p className="footnote">
                Состав команды для будущих прав доступа. Пока приложение
                работает локально от имени владельца.
              </p>
              {state.projects.map((p) => (
                <details key={p.id} className="spaced">
                  <summary>{p.title}</summary>
                  <div className="form-grid spaced">
                    {state.employees.map((e) => (
                      <label className="check-label" key={e.id}>
                        <input
                          type="checkbox"
                          checked={p.memberIds?.includes(e.id) || false}
                          onChange={(event) =>
                            update((s) => ({
                              ...s,
                              projects: s.projects.map((x) =>
                                x.id === p.id
                                  ? {
                                      ...x,
                                      memberIds: event.target.checked
                                        ? [...(x.memberIds || []), e.id]
                                        : (x.memberIds || []).filter(
                                            (id) => id !== e.id,
                                          ),
                                    }
                                  : x,
                              ),
                            }))
                          }
                        />
                        {e.name}
                      </label>
                    ))}
                  </div>
                </details>
              ))}
            </section>
          </>
        )}
        {page === 'news' && <News sources={state.sources} update={update} />}
        {page === 'feed' && (
          <>
            <div className="segmented feed-tabs">
              <button
                aria-pressed={feedTab === 'feed'}
                onClick={() => setFeedTab('feed')}
              >
                Лента событий
              </button>
              <button
                aria-pressed={feedTab === 'backlog'}
                onClick={() => setFeedTab('backlog')}
              >
                Бэклог{' '}
                <span className="count">
                  {state.ideas.filter((i) => !i.taskId).length}
                </span>
              </button>
            </div>
            {feedTab === 'feed' ? (
              <div className="timeline">
                {activity.map((e) => (
                  <article className="feed-card" key={e.id}>
                    <span
                      className={
                        'feed-icon ' +
                        (e.kind === 'comment' ? 'purple' : 'blue')
                      }
                    >
                      {e.kind === 'comment' ? (
                        <MessageCircle size={20} />
                      ) : (
                        <Activity size={20} />
                      )}
                    </span>
                    <div>
                      <small>
                        Я · {dateLabel(e.at)} ·{' '}
                        {e.kind === 'comment' ? 'Обсуждение' : 'Событие задачи'}
                      </small>
                      <h3>{e.text}</h3>
                      <button
                        className="task-reference"
                        onClick={() => setSelected(e.taskId)}
                      >
                        <CheckSquare size={14} />
                        {state.tasks.find((t) => t.id === e.taskId)?.title}
                        <ChevronRight size={14} />
                      </button>
                    </div>
                  </article>
                ))}
                {!activity.length && (
                  <p className="muted">
                    События задач появятся здесь автоматически.
                  </p>
                )}
              </div>
            ) : (
              <>
                <form
                  className="idea-form panel"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const form = e.currentTarget;
                    const text = String(new FormData(form).get('text')).trim();
                    if (!text) return;
                    update((s) => ({
                      ...s,
                      ideas: [{ id: uid(), text, at: now() }, ...s.ideas],
                    }));
                    form.reset();
                  }}
                >
                  <Sparkles size={20} />
                  <input
                    name="text"
                    placeholder="Есть идея? Сохрани, пока не забылась…"
                    aria-label="Новая идея"
                    required
                    maxLength={1000}
                  />
                  <button className="primary">
                    <Plus size={16} />
                    Добавить
                  </button>
                </form>
                <div className="ideas">
                  {state.ideas.map((i) => (
                    <article className="panel idea" key={i.id}>
                      <span className="eyebrow">{dateLabel(i.at)}</span>
                      <h3>{i.text}</h3>
                      {i.taskId ? (
                        <button
                          className="text-button"
                          onClick={() => setSelected(i.taskId!)}
                        >
                          <Check size={16} />
                          Открыть задачу
                        </button>
                      ) : (
                        <button
                          className="text-button"
                          onClick={() => {
                            setIdeaId(i.id);
                            setCreating('task');
                          }}
                        >
                          Превратить в задачу <ArrowRight size={15} />
                        </button>
                      )}
                    </article>
                  ))}
                </div>
              </>
            )}
          </>
        )}
        {page === 'settings' && (
          <div className="settings-grid">
            <section className="panel">
              <h2>Данные и хранение</h2>
              <p className="muted">
                Сейчас данные сохраняются только в этом браузере. Устройства и
                сотрудники пока не синхронизируются.
              </p>
              <button
                className="secondary"
                onClick={() =>
                  download(
                    'lifeos-backup-' + dateKey() + '.json',
                    backup,
                    'application/json',
                  )
                }
              >
                <Download size={16} />
                Скачать резервную копию
              </button>
              <hr />
              <h3>Выгрузка задач</h3>
              <p className="muted">
                Статусы, ответственные, сроки, даты создания и закрытия.
              </p>
              <button className="secondary" onClick={csv}>
                <Download size={16} />
                Экспорт CSV
              </button>
            </section>
            <section className="panel">
              <h2>Подключения</h2>
              {[
                {
                  title: 'Supabase',
                  text: 'Общая база, вход и права сотрудников',
                  status: 'Следующий этап',
                },
                {
                  title: 'Google Диск',
                  text: 'Ссылки на файлы доступны в карточке задачи',
                  status: 'Ссылки работают',
                },
                {
                  title: 'RSS',
                  text: 'Автоматическое обновление без ИИ',
                  status: 'Нужен Pages API',
                },
              ].map((i) => (
                <div className="integration" key={i.title}>
                  <span className="integration-icon">
                    <Circle size={17} />
                  </span>
                  <div>
                    <h3>{i.title}</h3>
                    <p>{i.text}</p>
                    <small>{i.status}</small>
                  </div>
                </div>
              ))}
            </section>
            <section className="panel">
              <h2>Сотрудники</h2>
              <p className="muted">
                После подключения Supabase администратор сможет выдавать учетные
                записи вручную. Открытой регистрации не будет.
              </p>
              <div className="source-row">
                <span>Я · локальный пользователь</span>
                <span className="pill">Владелец</span>
              </div>
            </section>
            <section className="panel">
              <h2>Основа LifeOS</h2>
              <p className="muted">React · TypeScript · Cloudflare Pages</p>
              <p className="footnote">
                Версия 0.2 · Демонстрационные проекты можно использовать для
                знакомства с интерфейсом. Платных API и ИИ-вызовов нет.
              </p>
            </section>
          </div>
        )}
        <footer className="page-footer">
          <span>LifeOS</span>
          <span>Своё пространство. Свой ритм.</span>
        </footer>
      </main>
      <nav className="dock" aria-label="Основная навигация">
        {nav.map((n) => (
          <button
            key={n.id}
            aria-current={page === n.id ? 'page' : undefined}
            onClick={() => navigate(n.id)}
          >
            <n.icon size={21} strokeWidth={page === n.id ? 2 : 1.65} />
            <span>{n.label}</span>
            {page === n.id && <i />}
          </button>
        ))}
      </nav>
      {creating === 'task' && (
        <Modal
          title="Новая задача"
          close={() => {
            setCreating(null);
            setIdeaId(null);
          }}
        >
          <form className="editor-form" onSubmit={createTask}>
            <label>
              Название
              <input
                name="title"
                autoFocus
                required
                maxLength={240}
                placeholder="Что нужно сделать?"
                defaultValue={
                  state.ideas.find((i) => i.id === ideaId)?.text || ''
                }
              />
            </label>
            <label>
              Описание
              <textarea
                name="description"
                placeholder="Контекст и ожидаемый результат"
              />
            </label>
            <div className="form-grid">
              <label>
                Проект
                <select
                  name="projectId"
                  defaultValue={projectFilter || state.projects[0]?.id}
                  required
                >
                  {state.projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Ответственный
                <select name="owner" defaultValue="me">
                  {state.employees.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Дедлайн
                <input type="date" name="due" />
              </label>
              <label>
                Приоритет
                <select name="priority">
                  <option>Обычный</option>
                  <option>Высокий</option>
                </select>
              </label>
            </div>
            <button className="primary">Создать задачу</button>
          </form>
        </Modal>
      )}
      {creating === 'project' && (
        <Modal title="Новый проект" close={() => setCreating(null)}>
          <form className="editor-form" onSubmit={createProject}>
            <label>
              Название
              <input
                name="title"
                required
                autoFocus
                maxLength={120}
                placeholder="Название проекта"
              />
            </label>
            <label>
              Описание
              <textarea
                name="description"
                placeholder="Для чего этот проект?"
              />
            </label>
            <label>
              Родительский проект
              <select name="parentId">
                <option value="">Самостоятельный проект</option>
                {state.projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Цвет
              <input type="color" name="color" defaultValue="#007aff" />
            </label>
            <button className="primary">Создать проект</button>
          </form>
        </Modal>
      )}
      {task && (
        <TaskDetail
          key={task.id}
          task={task}
          state={state}
          update={update}
          close={() => setSelected(null)}
          openTask={setSelected}
        />
      )}
    </div>
  );
}
