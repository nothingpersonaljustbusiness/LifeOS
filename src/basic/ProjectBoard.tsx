import { useState } from 'react';
import {
  FileText,
  ListChecks,
  Users,
  Plus,
  ChevronRight,
  Paperclip,
  Link2,
  Search,
  X,
  Minus,
  Maximize2,
  LayoutGrid,
  FolderPlus,
  Columns3,
} from 'lucide-react';
import { uid, dateLabel, type Project, type State } from '../lib/model';
import type { Update } from '../components/TaskDetail';
import { ResourceAdder, ResourceList } from './Resources';
import PropertyPicker from './PropertyPicker';
import Modal from '../components/Modal';
import './extensions.css';
import './project-desktop.css';

// Desktop / dock / Finder interaction model inspired by Renovamen/playground-macos.
// This implementation reuses LifeOS data and is independent of its window manager.
function documentCount(count: number) {
  const form = new Intl.PluralRules('ru').select(count);
  return `${count} ${form === 'one' ? 'документ' : form === 'few' ? 'документа' : 'документов'}`;
}
function FolderIcon() {
  return (
    <span className="mac-folder-icon" aria-hidden="true">
      <span />
    </span>
  );
}
export default function ProjectBoard({
  project,
  state,
  update,
  openTask,
  showTasks,
  newTask,
}: {
  project: Project;
  state: State;
  update: Update;
  openTask: (id: string) => void;
  showTasks: () => void;
  newTask: () => void;
}) {
  const [folder, setFolder] = useState('all'),
    [creating, setCreating] = useState(false),
    [adding, setAdding] = useState<'file' | 'link' | null>(null);
  const [finder, setFinder] = useState(false),
    [maximized, setMaximized] = useState(false),
    [search, setSearch] = useState(''),
    [tasksVisible, setTasksVisible] = useState(true),
    [teamVisible, setTeamVisible] = useState(true);
  const tasks = state.tasks.filter((t) => t.projectId === project.id),
    folders = (state.documentFolders || []).filter(
      (f) => f.projectId === project.id,
    ),
    resources = (state.resources || []).filter(
      (r) => r.projectId === project.id,
    );
  const active = tasks.filter((t) => t.stage !== 'Готово'),
    completed = tasks.length - active.length,
    members = state.employees.filter((e) => project.memberIds?.includes(e.id));
  const filtered = resources.filter(
    (r) =>
      (folder === 'all' ||
        (folder === 'none' ? !r.folderId : r.folderId === folder)) &&
      r.title.toLowerCase().includes(search.toLowerCase()),
  );
  const folderName =
    folder === 'all'
      ? 'Все документы'
      : folder === 'none'
        ? 'Без папки'
        : folders.find((f) => f.id === folder)?.title || 'Документы';
  const folderItems = [
    { id: 'all', title: 'Все документы', count: resources.length },
    {
      id: 'none',
      title: 'Без папки',
      count: resources.filter((r) => !r.folderId).length,
    },
    ...folders.map((f) => ({
      ...f,
      count: resources.filter((r) => r.folderId === f.id).length,
    })),
  ];
  function openFolder(id: string) {
    setFolder(id);
    setSearch('');
    setAdding(null);
    setFinder(true);
  }
  function createFolder() {
    setCreating(true);
  }
  return (
    <div className="mac-desktop">
      <div className="mac-menubar">
        <span className="mac-space-title">
          <LayoutGrid size={14} />
          <b>Рабочий стол</b>
        </span>
        <button onClick={() => openFolder('all')}>Документы</button>
        <button onClick={createFolder}>Новая папка</button>
        <span className="mac-desktop-date">
          {new Date().toLocaleDateString('ru-RU', {
            day: 'numeric',
            month: 'long',
            timeZone: 'Europe/Moscow',
          })}
        </span>
      </div>
      <div className="mac-desktop-scroll">
        <div className="mac-desktop-greeting">
          <div>
            <small>ПРОСТРАНСТВО ПРОЕКТА</small>
            <h2>{project.title}</h2>
            <p>
              {active.length} открыто · {completed} завершено
            </p>
          </div>
          <button aria-label="Новая папка проекта" onClick={createFolder}>
            <FolderPlus size={16} />
            Создать папку
          </button>
        </div>
        <div className="mac-desktop-content">
          <div className="mac-widgets">
            {tasksVisible && (
              <section className="mac-task-widget" aria-label="Задачи проекта">
                <header>
                  <span className="mac-app-icon tasks">
                    <ListChecks size={20} />
                  </span>
                  <div>
                    <h2>Задачи</h2>
                    <span>
                      {active.length
                        ? 'Всё важное под рукой'
                        : 'Можно выдохнуть'}
                    </span>
                  </div>
                  <button
                    aria-label="Скрыть виджет задач"
                    onClick={() => setTasksVisible(false)}
                  >
                    <Minus size={16} />
                  </button>
                </header>
                <div className="mac-task-total">
                  <b>{active.length}</b>
                  <span>открытых задач</span>
                  <button onClick={newTask} aria-label="Новая задача">
                    <Plus size={18} />
                  </button>
                </div>
                <div className="mac-task-list">
                  {(active.length ? active : tasks).slice(0, 5).map((t) => (
                    <button key={t.id} onClick={() => openTask(t.id)}>
                      <span
                        className={
                          'mac-task-circle ' +
                          (t.stage === 'Готово' ? 'done' : '')
                        }
                      />
                      <span>
                        {t.title}
                        <small>
                          {t.owner || 'Не назначен'}
                          {t.due ? ' · ' + dateLabel(t.due) : ''}
                        </small>
                      </span>
                      <ChevronRight size={13} />
                    </button>
                  ))}
                  {!tasks.length && <p>Создайте первую задачу проекта.</p>}
                </div>
                <footer>
                  <progress
                    aria-label="Прогресс проекта"
                    value={completed}
                    max={tasks.length || 1}
                  />
                  <button onClick={showTasks}>
                    Открыть канбан <ChevronRight size={13} />
                  </button>
                </footer>
              </section>
            )}
            {teamVisible && (
              <section className="mac-team-widget" aria-label="Команда проекта">
                <header>
                  <h2>
                    <Users size={16} />
                    Команда <small>{members.length}</small>
                  </h2>
                  <PropertyPicker
                    label="Выбрать участников проекта"
                    value={<Plus size={16} />}
                  >
                    {() => (
                      <div className="project-member-picker">
                        {state.employees.map((e) => (
                          <label key={e.id}>
                            <input
                              type="checkbox"
                              checked={!!project.memberIds?.includes(e.id)}
                              onChange={() =>
                                update((s) => ({
                                  ...s,
                                  projects: s.projects.map((p) =>
                                    p.id === project.id
                                      ? {
                                          ...p,
                                          memberIds: p.memberIds?.includes(e.id)
                                            ? p.memberIds.filter(
                                                (id) => id !== e.id,
                                              )
                                            : [...(p.memberIds || []), e.id],
                                        }
                                      : p,
                                  ),
                                }))
                              }
                            />
                            {e.name}
                          </label>
                        ))}
                      </div>
                    )}
                  </PropertyPicker>
                  <button
                    aria-label="Скрыть виджет команды"
                    onClick={() => setTeamVisible(false)}
                  >
                    <Minus size={14} />
                  </button>
                </header>
                {members.length ? (
                  <div className="mac-members">
                    {members.map((m) => (
                      <div className="widget-member" key={m.id}>
                        <span className="basic-avatar">
                          {m.name
                            .split(/\s+/)
                            .slice(0, 2)
                            .map((w) => w[0])
                            .join('')}
                        </span>
                        <span>
                          {m.name}
                          <small>
                            {
                              tasks.filter(
                                (t) =>
                                  t.ownerId === m.id && t.stage !== 'Готово',
                              ).length
                            }{' '}
                            открытых задач
                          </small>
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p>Добавьте участников кнопкой «+».</p>
                )}
              </section>
            )}
          </div>
          <section className="mac-desktop-folders" aria-label="Папки проекта">
            <h2>Папки проекта</h2>
            <div className="mac-folder-grid">
              {folderItems.map((f) => (
                <button
                  className="mac-folder"
                  key={f.id}
                  onClick={() => openFolder(f.id)}
                  aria-label={f.title + ' · ' + f.count}
                >
                  <FolderIcon />
                  <span>{f.title}</span>
                  <small>{documentCount(f.count)}</small>
                </button>
              ))}
              <button
                className="mac-folder mac-new-folder"
                onClick={createFolder}
                aria-label="Создать папку"
              >
                <span className="mac-folder-create">
                  <Plus size={26} />
                </span>
                <span>Новая папка</span>
              </button>
            </div>
            <p>Нажмите на папку, чтобы открыть документы.</p>
          </section>
        </div>
      </div>
      <nav className="mac-dock" aria-label="Панель рабочего стола">
        <button
          aria-label="Документы проекта"
          onClick={() => openFolder('all')}
        >
          <span className="dock-tooltip">Документы</span>
          <span className="mac-app-icon documents">
            <FileText size={28} />
          </span>
          <i className={finder ? 'running' : ''} />
        </button>
        <button
          aria-label="Показать виджет задач"
          onClick={() => setTasksVisible(true)}
        >
          <span className="dock-tooltip">Задачи</span>
          <span className="mac-app-icon tasks">
            <ListChecks size={28} />
          </span>
          <i className={tasksVisible ? 'running' : ''} />
        </button>
        <button
          aria-label="Показать виджет команды"
          onClick={() => setTeamVisible(true)}
        >
          <span className="dock-tooltip">Команда</span>
          <span className="mac-app-icon team">
            <Users size={28} />
          </span>
          <i className={teamVisible ? 'running' : ''} />
        </button>
        <span className="mac-dock-divider" />
        <button aria-label="Открыть канбан" onClick={showTasks}>
          <span className="dock-tooltip">Канбан</span>
          <span className="mac-app-icon kanban">
            <Columns3 size={27} />
          </span>
          <i />
        </button>
        <button aria-label="Новая папка" onClick={createFolder}>
          <span className="dock-tooltip">Новая папка</span>
          <span className="mac-app-icon new-folder">
            <FolderPlus size={28} />
          </span>
          <i />
        </button>
      </nav>
      {creating && (
        <Modal
          title="Новая папка"
          className="mac-folder-dialog"
          close={() => setCreating(false)}
        >
          <form
            className="mac-create-folder"
            onSubmit={(e) => {
              e.preventDefault();
              const title = String(
                new FormData(e.currentTarget).get('title'),
              ).trim();
              if (!title) return;
              const id = uid();
              update((s) => ({
                ...s,
                documentFolders: [
                  ...(s.documentFolders || []),
                  { id, projectId: project.id, title },
                ],
              }));
              setCreating(false);
            }}
          >
            <FolderIcon />
            <label>
              Название папки
              <input
                autoFocus
                name="title"
                aria-label="Название папки"
                placeholder="Например, Материалы"
                required
                maxLength={100}
              />
            </label>
            <div>
              <button type="button" onClick={() => setCreating(false)}>
                Отмена
              </button>
              <button className="basic-primary" aria-label="Сохранить папку">
                Создать
              </button>
            </div>
          </form>
        </Modal>
      )}
      {finder && (
        <Modal
          title="Документы проекта"
          className={'mac-finder ' + (maximized ? 'maximized' : '')}
          close={() => setFinder(false)}
        >
          <div className="mac-finder-toolbar">
            <div className="mac-traffic">
              <button
                className="close"
                aria-label="Закрыть документы"
                onClick={() => setFinder(false)}
              >
                <X size={9} />
              </button>
              <button
                className="minimize"
                aria-label="Свернуть документы"
                onClick={() => setFinder(false)}
              >
                <Minus size={9} />
              </button>
              <button
                className="maximize"
                aria-label={
                  maximized ? 'Обычный размер окна' : 'Развернуть документы'
                }
                onClick={() => setMaximized((x) => !x)}
              >
                <Maximize2 size={8} />
              </button>
            </div>
            <b>{folderName}</b>
            <label className="mac-finder-search">
              <Search size={14} />
              <input
                aria-label="Поиск документов"
                placeholder="Поиск"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
          </div>
          <div className="mac-finder-body">
            <aside>
              <h3>{project.title}</h3>
              {folderItems.map((f) => (
                <button
                  key={f.id}
                  className={folder === f.id ? 'selected' : ''}
                  onClick={() => {
                    setFolder(f.id);
                    setAdding(null);
                  }}
                >
                  <FileText size={14} />
                  <span>{f.title}</span>
                  <small>{f.count}</small>
                </button>
              ))}
            </aside>
            <section aria-label="Документы проекта">
              <header>
                <span>{documentCount(filtered.length)}</span>
                <PropertyPicker
                  label="Добавить документ"
                  value={
                    <>
                      <Plus size={14} />
                      <span>Добавить</span>
                    </>
                  }
                >
                  {(close) => (
                    <div className="property-options">
                      <button
                        className="property-option"
                        onClick={() => {
                          close();
                          setAdding('file');
                        }}
                      >
                        <Paperclip size={15} />
                        Файл
                      </button>
                      <button
                        className="property-option"
                        onClick={() => {
                          close();
                          setAdding('link');
                        }}
                      >
                        <Link2 size={15} />
                        Ссылка
                      </button>
                    </div>
                  )}
                </PropertyPicker>
              </header>
              {adding && (
                <ResourceAdder
                  kind={adding}
                  projectId={project.id}
                  folderId={
                    ['all', 'none'].includes(folder) ? undefined : folder
                  }
                  update={update}
                  close={() => setAdding(null)}
                />
              )}
              <ResourceList
                resources={filtered}
                state={state}
                update={update}
                moveFolders
              />
              {!filtered.length && !adding && (
                <div className="mac-finder-empty">
                  <FolderIcon />
                  <h3>{search ? 'Ничего не найдено' : 'Здесь пока пусто'}</h3>
                  <p>
                    {search
                      ? 'Попробуйте другое название.'
                      : 'Добавьте файл или ссылку. Вложения задач тоже доступны здесь.'}
                  </p>
                </div>
              )}
            </section>
          </div>
        </Modal>
      )}
    </div>
  );
}
