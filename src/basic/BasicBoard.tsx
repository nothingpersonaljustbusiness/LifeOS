import Today from '../today/Today';
import { downloadFile, safeLink } from './resources';
import { useState, type FormEvent } from 'react';
import {
  AlignLeft,
  CalendarDays,
  Check,
  ChevronDown,
  Columns3,
  Download,
  Menu,
  Plus,
  Search,
  Users,
  X,
} from 'lucide-react';
import { useWorkspace, download } from '../lib/storage';
import {
  dateKey,
  dateLabel,
  overdue,
  uid,
  type State,
  type Task,
} from '../lib/model';
import Modal from '../components/Modal';
import {
  addTask,
  editTask,
  lists,
  listStage,
  moveTask,
  type ListStage,
} from './taskActions';
import BasicTask from './BasicTask';
import ProjectBoard from './ProjectBoard';
import './board.css';

function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0] || '')
    .join('')
    .toUpperCase();
}
function Card({
  task,
  state,
  open,
  dragging,
  setDragging,
  move,
}: {
  task: Task;
  state: State;
  open: (id: string) => void;
  dragging: string | null;
  setDragging: (id: string | null) => void;
  move: (id: string, stage: ListStage, before?: string) => void;
}) {
  const project = state.projects.find((p) => p.id === task.projectId);
  const person = state.employees.find((p) => p.id === task.ownerId);
  const name = person?.name || task.owner;
  return (
    <button
      className={'basic-card ' + (dragging === task.id ? 'is-dragging' : '')}
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData('text/plain', task.id);
        e.dataTransfer.effectAllowed = 'move';
        setDragging(task.id);
      }}
      onDragEnd={() => setDragging(null)}
      onDragOver={(e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
      }}
      onDrop={(e) => {
        e.preventDefault();
        e.stopPropagation();
        move(
          e.dataTransfer.getData('text/plain'),
          listStage(task.stage),
          task.id,
        );
      }}
      onClick={(e) => {
        e.currentTarget.focus();
        open(task.id);
      }}
    >
      <span
        className="basic-card-label"
        title={project?.title}
        style={{ background: project?.color || '#579dff' }}
      />
      <h3>{task.title}</h3>
      <div className="basic-card-meta">
        {task.description && (
          <span title="Есть описание" aria-label="Есть описание">
            <AlignLeft size={15} />
          </span>
        )}
        {task.due && (
          <span
            className={
              'due-chip ' +
              (task.stage === 'Готово'
                ? 'done'
                : overdue(task)
                  ? 'overdue'
                  : '')
            }
            title={'Дедлайн: ' + task.due}
          >
            {task.stage === 'Готово' ? (
              <Check size={14} />
            ) : (
              <CalendarDays size={14} />
            )}{' '}
            {dateLabel(task.due)}
          </span>
        )}
        {task.stage === 'На проверке' && (
          <span className="review-chip">На проверке</span>
        )}
        {name && (
          <span
            className="basic-avatar"
            title={'Ответственный: ' + name}
            aria-label={'Ответственный: ' + name}
          >
            {initials(name)}
          </span>
        )}
      </div>
    </button>
  );
}
export default function BasicBoard() {
  const { state, update, error, backup } = useWorkspace();
  const [view, setView] = useState<'today' | 'overview' | 'tasks'>('today');
  const [project, setProject] = useState('all'),
    [query, setQuery] = useState(''),
    [owner, setOwner] = useState('all');
  const [selected, setSelected] = useState<string | null>(null),
    [composer, setComposer] = useState<ListStage | null>(null),
    [dragging, setDragging] = useState<string | null>(null);
  const [sidebar, setSidebar] = useState(false),
    [newBoard, setNewBoard] = useState(false),
    [members, setMembers] = useState(false);
  const title =
    project === 'all'
      ? 'Мои задачи'
      : state.projects.find((p) => p.id === project)?.title || 'Доска';
  const tasks = state.tasks.filter(
    (t) =>
      (project === 'all' || t.projectId === project) &&
      (!query ||
        t.title.toLowerCase().includes(query.toLowerCase()) ||
        t.description.toLowerCase().includes(query.toLowerCase())) &&
      (owner === 'all' ||
        (owner === 'none'
          ? !t.owner
          : t.ownerId === owner ||
            (!t.ownerId &&
              state.employees.find((e) => e.id === owner)?.name === t.owner))),
  );
  const task = state.tasks.find((t) => t.id === selected);
  const move = (id: string, stage: ListStage, before?: string) => {
    update((s) => moveTask(s, id, stage, before));
    setDragging(null);
  };
  function choose(id: string) {
    setProject(id);
    setView(id === 'all' ? 'tasks' : 'overview');
    setSidebar(false);
    setComposer(null);
  }
  function createBoard(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const title = String(new FormData(e.currentTarget).get('title')).trim();
    if (!title) return;
    const id = uid();
    update((s) => ({
      ...s,
      projects: [
        ...s.projects,
        { id, title, description: '', color: '#579dff' },
      ],
    }));
    choose(id);
    setNewBoard(false);
  }
  return (
    <div className="board-app home-theme">
      <header className="board-topbar">
        <button
          className="board-menu-button"
          aria-label="Показать доски"
          aria-expanded={sidebar}
          onClick={() => setSidebar((x) => !x)}
        >
          <Menu size={20} />
        </button>
        <button
          className="board-brand"
          onClick={() => {
            setView('today');
            setSidebar(false);
          }}
        >
          <Columns3 size={23} />
          <b>LifeOS</b>
        </button>

        <label className="board-search">
          <Search size={17} />
          <input
            aria-label="Поиск задач"
            placeholder="Поиск задач"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              if (view === 'today') {
                setProject('all');
                setView('tasks');
              }
            }}
          />
          {query && (
            <button
              type="button"
              aria-label="Очистить поиск"
              onClick={() => setQuery('')}
            >
              <X size={15} />
            </button>
          )}
        </label>
        <button
          className="board-icon-button"
          title="Скачать резервную копию"
          aria-label="Скачать резервную копию"
          onClick={() =>
            download(
              'lifeos-main-' + dateKey() + '.json',
              backup,
              'application/json',
            )
          }
        >
          <Download size={19} />
        </button>
        <span className="top-avatar" title="Локальный владелец">
          Я
        </span>
      </header>
      <div className="board-workspace">
        {sidebar && (
          <button
            className="sidebar-scrim"
            aria-label="Закрыть список досок"
            onClick={() => setSidebar(false)}
          />
        )}
        <aside className={'board-sidebar ' + (sidebar ? 'is-open' : '')}>
          <div className="workspace-heading">
            <span className="workspace-icon">L</span>
            <div>
              <b>Моё пространство</b>
              <small>Задачи и проекты</small>
            </div>
          </div>
          <button
            className="home-nav"
            onClick={() => {
              setView('today');
              setSidebar(false);
            }}
          >
            Сегодня
          </button>
          <div className="sidebar-section">
            <div className="sidebar-heading">
              <h2>Проекты</h2>
              <button
                title="Создать доску"
                aria-label="Создать доску"
                onClick={() => setNewBoard((x) => !x)}
              >
                <Plus size={17} />
              </button>
            </div>
            <button
              className={
                'board-nav-item ' +
                (project === 'all' && view !== 'today' ? 'selected' : '')
              }
              onClick={() => choose('all')}
            >
              <Columns3 size={17} />
              <span>Все задачи</span>
              <small>{state.tasks.length}</small>
            </button>
            {state.projects.map((p) => (
              <button
                className={
                  'board-nav-item ' + (project === p.id ? 'selected' : '')
                }
                key={p.id}
                onClick={() => choose(p.id)}
              >
                <span
                  className="board-swatch"
                  style={{ background: p.color }}
                />
                <span>{p.title}</span>
              </button>
            ))}
            {newBoard && (
              <form className="new-board-form" onSubmit={createBoard}>
                <input
                  autoFocus
                  name="title"
                  aria-label="Название доски"
                  placeholder="Название доски"
                  required
                  maxLength={100}
                />
                <div className="basic-form-actions">
                  <button className="basic-primary">Создать доску</button>
                  <button
                    type="button"
                    aria-label="Отмена создания доски"
                    onClick={() => setNewBoard(false)}
                  >
                    <X size={17} />
                  </button>
                </div>
              </form>
            )}
          </div>
          <div className="sidebar-bottom">
            <button
              className="board-nav-item"
              onClick={() => {
                setMembers(true);
                setSidebar(false);
              }}
            >
              <Users size={17} />
              <span>Ответственные</span>
            </button>
            <p>Данные в этом браузере</p>
          </div>
        </aside>
        <main className="basic-board-main">
          {view !== 'today' && (
            <div className="board-heading">
              <div className="board-title-line">
                <h1>{title}</h1>
                <span className="board-task-count">{tasks.length}</span>
              </div>
              <div className="board-controls">
                {project !== 'all' && (
                  <div className="project-view-switch">
                    <button
                      aria-pressed={view === 'overview'}
                      onClick={() => setView('overview')}
                    >
                      Обзор
                    </button>
                    <button
                      aria-pressed={view === 'tasks'}
                      onClick={() => setView('tasks')}
                    >
                      Канбан
                    </button>
                  </div>
                )}
                {(project === 'all' || view === 'tasks') && (
                  <>
                    <label className="owner-filter">
                      <Users size={16} />
                      <select
                        aria-label="Фильтр ответственных"
                        value={owner}
                        onChange={(e) => setOwner(e.target.value)}
                      >
                        <option value="all">Все участники</option>
                        <option value="none">Без ответственного</option>
                        {state.employees.map((e) => (
                          <option key={e.id} value={e.id}>
                            {e.name}
                          </option>
                        ))}
                      </select>
                      <ChevronDown size={14} />
                    </label>
                    {(query || owner !== 'all') && (
                      <button
                        className="clear-filters"
                        onClick={() => {
                          setQuery('');
                          setOwner('all');
                        }}
                      >
                        Сбросить
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          )}
          {error && (
            <p className="basic-error" role="alert">
              {error}{' '}
              <button
                onClick={() =>
                  download('lifeos-backup.json', backup, 'application/json')
                }
              >
                Скачать копию
              </button>
            </p>
          )}
          {view === 'today' ? (
            <Today
              tasks={state.tasks.map((t) => ({
                id: t.id,
                projectId: t.projectId,
                title: t.title,
                due: t.due,
                done: t.stage === 'Готово',
                doing: t.stage === 'В работе',
                mine:
                  t.owner === 'Я' ||
                  state.employees.some(
                    (e) =>
                      e.role === 'Владелец' &&
                      (t.ownerId === e.id || t.owner === e.name),
                  ),
              }))}
              projects={state.projects}
              openTask={setSelected}
              openProject={choose}
              files={[...(state.resources || [])]
                .sort((a, b) => b.at.localeCompare(a.at))
                .map((r) => ({
                  id: r.id,
                  title: r.title,
                  projectId: r.projectId,
                  open: () => {
                    if (r.kind === 'file') return downloadFile(r);
                    const url = safeLink(r.url || '');
                    if (url) window.open(url, '_blank', 'noopener,noreferrer');
                    else throw new Error('Некорректная ссылка');
                  },
                }))}
            />
          ) : project !== 'all' && view === 'overview' ? (
            <ProjectBoard
              key={project}
              project={state.projects.find((p) => p.id === project)!}
              state={state}
              update={update}
              openTask={setSelected}
              showTasks={() => setView('tasks')}
              newTask={() => {
                setView('tasks');
                setComposer('Входящие');
              }}
            />
          ) : (
            <div className="basic-board-lists" aria-label="Доска задач">
              {lists.map((list) => {
                const items = tasks.filter(
                  (t) => listStage(t.stage) === list.stage,
                );
                return (
                  <section
                    className={'basic-list ' + (dragging ? 'can-drop' : '')}
                    aria-label={list.title}
                    key={list.stage}
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.dataTransfer.dropEffect = 'move';
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      move(e.dataTransfer.getData('text/plain'), list.stage);
                    }}
                  >
                    <div className="basic-list-heading">
                      <h2>{list.title}</h2>
                      <span>{items.length}</span>
                    </div>
                    <div className="basic-list-cards">
                      {items.map((t) => (
                        <Card
                          key={t.id}
                          task={t}
                          state={state}
                          open={setSelected}
                          dragging={dragging}
                          setDragging={setDragging}
                          move={move}
                        />
                      ))}
                      {!items.length && (
                        <p className="empty-list">
                          {query || owner !== 'all'
                            ? 'Нет задач по фильтру'
                            : 'Пока нет задач'}
                        </p>
                      )}
                    </div>
                    {composer === list.stage ? (
                      <form
                        className="card-composer"
                        onSubmit={(e) => {
                          e.preventDefault();
                          const form = e.currentTarget;
                          const data = new FormData(form);
                          const title = String(data.get('title')).trim();
                          if (!title) return;
                          const projectId =
                            project === 'all'
                              ? String(data.get('project'))
                              : project;
                          update((s) =>
                            addTask(s, title, projectId, list.stage),
                          );
                          setQuery('');
                          setOwner('all');
                          form.reset();
                          form.querySelector('textarea')?.focus();
                        }}
                      >
                        <textarea
                          autoFocus
                          name="title"
                          aria-label={'Название новой задачи: ' + list.title}
                          placeholder="Что нужно сделать?"
                          maxLength={240}
                          rows={3}
                          required
                          onKeyDown={(e) => {
                            if (e.key === 'Escape') {
                              e.preventDefault();
                              setComposer(null);
                            }
                            if (
                              e.key === 'Enter' &&
                              !e.shiftKey &&
                              !e.nativeEvent.isComposing
                            ) {
                              e.preventDefault();
                              e.currentTarget.form?.requestSubmit();
                            }
                          }}
                        />
                        {project === 'all' && (
                          <select
                            name="project"
                            aria-label="Доска новой задачи"
                            required
                          >
                            {state.projects.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.title}
                              </option>
                            ))}
                          </select>
                        )}
                        <div className="basic-form-actions">
                          <button className="basic-primary">
                            Добавить задачу
                          </button>
                          <button
                            type="button"
                            aria-label="Закрыть добавление задачи"
                            onClick={() => setComposer(null)}
                          >
                            <X size={20} />
                          </button>
                        </div>
                      </form>
                    ) : (
                      <button
                        className="add-card-button"
                        onClick={() => setComposer(list.stage)}
                      >
                        <Plus size={18} />
                        Добавить карточку
                      </button>
                    )}
                  </section>
                );
              })}
            </div>
          )}
        </main>
      </div>
      {task && (
        <BasicTask
          storageError={error}
          key={task.id}
          task={task}
          state={state}
          update={update}
          close={() => setSelected(null)}
        />
      )}
      {members && (
        <Modal title="Ответственные" close={() => setMembers(false)}>
          <div className="basic-members">
            <p>
              Справочник для назначения задач. Вход сотрудников пока не
              подключен.
            </p>
            {state.employees.map((person) => (
              <label key={person.id}>
                <span className="basic-avatar">{initials(person.name)}</span>
                <input
                  aria-label={'Имя: ' + person.name}
                  defaultValue={person.name}
                  onBlur={(e) => {
                    const name = e.target.value.trim();
                    if (!name) {
                      e.target.value = person.name;
                      return;
                    }
                    if (name === person.name) return;
                    update((s) => {
                      const next = {
                        ...s,
                        employees: s.employees.map((p) =>
                          p.id === person.id ? { ...p, name } : p,
                        ),
                      };
                      return s.tasks
                        .filter(
                          (t) =>
                            t.ownerId === person.id ||
                            (!t.ownerId && t.owner === person.name),
                        )
                        .reduce(
                          (acc, t) =>
                            editTask(acc, t.id, { ownerId: person.id }),
                          next,
                        );
                    });
                  }}
                />
              </label>
            ))}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const form = e.currentTarget;
                const name = String(new FormData(form).get('name')).trim();
                if (!name) return;
                update((s) => ({
                  ...s,
                  employees: [
                    ...s.employees,
                    {
                      id: uid(),
                      name,
                      position: '',
                      role: 'Сотрудник',
                      salaryCents: 0,
                    },
                  ],
                }));
                form.reset();
              }}
            >
              <input
                name="name"
                aria-label="Имя нового ответственного"
                placeholder="Имя сотрудника"
                required
                maxLength={100}
              />
              <button className="basic-primary">Добавить</button>
            </form>
          </div>
        </Modal>
      )}
    </div>
  );
}
