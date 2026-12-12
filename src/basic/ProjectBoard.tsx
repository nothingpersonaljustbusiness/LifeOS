import { useState } from 'react';
import {
  Folder,
  FileText,
  ListChecks,
  Users,
  Plus,
  ChevronRight,
  Columns3,
  Paperclip,
  Link2,
} from 'lucide-react';
import { uid, dateLabel, type Project, type State } from '../lib/model';
import type { Update } from '../components/TaskDetail';
import { ResourceAdder, ResourceList } from './Resources';
import PropertyPicker from './PropertyPicker';
import './extensions.css';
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
      folder === 'all' ||
      (folder === 'none' ? !r.folderId : r.folderId === folder),
  );
  return (
    <div className="project-digital-board">
      <div className="project-overview-line">
        <span>
          <Columns3 size={16} />
          Обзор проекта
        </span>
        <span>
          {active.length} открыто · {completed} завершено
        </span>
      </div>
      <div className="project-widget-grid">
        <section
          className="project-widget folders-widget"
          aria-label="Папки проекта"
        >
          <header>
            <h2>
              <Folder size={17} />
              Папки
            </h2>
            <button
              aria-label="Создать папку"
              onClick={() => setCreating((x) => !x)}
            >
              <Plus size={17} />
            </button>
          </header>
          <button
            className={'folder-row ' + (folder === 'all' ? 'active' : '')}
            onClick={() => setFolder('all')}
          >
            <FileText size={15} />
            <span>Все документы</span>
            <small>{resources.length}</small>
          </button>
          <button
            className={'folder-row ' + (folder === 'none' ? 'active' : '')}
            onClick={() => setFolder('none')}
          >
            <Folder size={15} />
            <span>Без папки</span>
            <small>{resources.filter((r) => !r.folderId).length}</small>
          </button>
          {folders.map((f) => (
            <button
              key={f.id}
              className={'folder-row ' + (folder === f.id ? 'active' : '')}
              onClick={() => setFolder(f.id)}
            >
              <Folder size={15} />
              <span>{f.title}</span>
              <small>
                {resources.filter((r) => r.folderId === f.id).length}
              </small>
            </button>
          ))}
          {creating && (
            <form
              className="extension-inline-form"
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
                setFolder(id);
                setCreating(false);
              }}
            >
              <input
                autoFocus
                name="title"
                aria-label="Название папки"
                placeholder="Название папки"
                required
                maxLength={100}
              />
              <button aria-label="Сохранить папку">
                <Plus size={16} />
              </button>
            </form>
          )}
          <p className="widget-hint">Группируйте файлы и ссылки по темам.</p>
        </section>
        <section
          className="project-widget tasks-widget"
          aria-label="Задачи проекта"
        >
          <header>
            <h2>
              <ListChecks size={17} />
              Задачи <small>{tasks.length}</small>
            </h2>
            <button className="widget-link" onClick={showTasks}>
              Открыть канбан <ChevronRight size={14} />
            </button>
          </header>
          {tasks.length > 0 && (
            <div className="project-progress">
              <progress
                aria-label="Прогресс проекта"
                value={completed}
                max={tasks.length}
              />
              <span>{Math.round((completed / tasks.length) * 100)}%</span>
            </div>
          )}
          <div className="widget-task-list">
            {(active.length ? active : tasks).slice(0, 6).map((t) => (
              <button
                className="widget-task"
                key={t.id}
                onClick={() => openTask(t.id)}
              >
                <span
                  className={
                    'task-status-dot ' + (t.stage === 'Готово' ? 'done' : '')
                  }
                />
                <span>
                  {t.title}
                  <small>
                    {t.owner || 'Не назначен'} · {t.stage}
                  </small>
                </span>
                {t.due && <time>{dateLabel(t.due)}</time>}
              </button>
            ))}
            {!tasks.length && (
              <p className="widget-empty">Добавьте первую задачу проекта.</p>
            )}
          </div>
          <button className="widget-add" onClick={newTask}>
            <Plus size={15} />
            Новая задача
          </button>
        </section>
        <section
          className="project-widget team-widget"
          aria-label="Команда проекта"
        >
          <header>
            <h2>
              <Users size={17} />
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
                                      ? p.memberIds.filter((id) => id !== e.id)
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
          </header>
          {members.map((m) => (
            <div className="widget-member" key={m.id}>
              <span className="basic-avatar">
                {m.name
                  .split(/\s+/)
                  .map((w) => w[0])
                  .slice(0, 2)
                  .join('')}
              </span>
              <span>
                {m.name}
                <small>
                  {
                    tasks.filter(
                      (t) => t.ownerId === m.id && t.stage !== 'Готово',
                    ).length
                  }{' '}
                  открытых задач
                </small>
              </span>
            </div>
          ))}
          {!members.length && (
            <p className="widget-empty">Выберите участников кнопкой «+».</p>
          )}
        </section>
        <section
          className="project-widget documents-widget"
          aria-label="Документы проекта"
        >
          <header>
            <h2>
              <FileText size={17} />
              {folder === 'all'
                ? 'Документы'
                : folder === 'none'
                  ? 'Без папки'
                  : folders.find((f) => f.id === folder)?.title}{' '}
              <small>{filtered.length}</small>
            </h2>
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
              folderId={['all', 'none'].includes(folder) ? undefined : folder}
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
            <p className="widget-empty">
              Файлы, ссылки и материалы из задач — в одном месте.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
