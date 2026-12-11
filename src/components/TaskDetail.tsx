import { money, totalBonus } from '../lib/business';
import TaskExtras from './TaskExtras';
import { useState } from 'react';
import { ExternalLink, Plus, Send, Check, Link2 } from 'lucide-react';
import Modal from './Modal';
import {
  stages,
  changeStage,
  now,
  uid,
  dateLabel,
  type Task,
  type State,
} from '../lib/model';
export type Update = (fn: (s: State) => State) => void;
export default function TaskDetail({
  task,
  state,
  update,
  close,
  openTask,
}: {
  task: Task;
  state: State;
  update: Update;
  close: () => void;
  openTask: (id: string) => void;
}) {
  const [tab, setTab] = useState<'comment' | 'event'>('comment');
  const [error, setError] = useState('');
  function edit(patch: Partial<Task>, text: string) {
    update((s) => ({
      ...s,
      tasks: s.tasks.map((t) => (t.id === task.id ? { ...t, ...patch } : t)),
      entries: [
        ...s.entries,
        { id: uid(), taskId: task.id, text, at: now(), kind: 'event' },
      ],
    }));
  }
  const children = state.tasks.filter((t) => t.parentId === task.id);
  return (
    <Modal title="Карточка задачи" close={close}>
      <div className="task-detail">
        <header className="task-header">
          <span className="eyebrow">
            {state.projects.find((p) => p.id === task.projectId)?.title}
          </span>
          {task.parentId && (
            <button
              className="text-button"
              onClick={() => openTask(task.parentId!)}
            >
              ↑ Родительская задача
            </button>
          )}
          <input
            className="title-input"
            aria-label="Название задачи"
            key={task.id}
            defaultValue={task.title}
            onBlur={(e) => {
              const title = e.target.value.trim();
              if (title && title !== task.title)
                edit({ title }, 'Изменено название задачи');
              else e.target.value = task.title;
            }}
          />
          <div className="task-people">
            {' '}
            <label>
              Ответственный
              <select
                aria-label="Ответственный"
                value={task.ownerId || (task.owner === 'Я' ? 'me' : '')}
                onChange={(e) => {
                  const person = state.employees.find(
                    (p) => p.id === e.target.value,
                  );
                  edit(
                    {
                      ownerId: person?.id,
                      owner: person?.name || '',
                      collaboratorIds: task.collaboratorIds?.filter(
                        (id) => id !== person?.id,
                      ),
                    },
                    `Ответственный: ${person?.name || 'не назначен'}`,
                  );
                }}
              >
                <option value="">Не назначен</option>
                {state.employees.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name}
                  </option>
                ))}
              </select>
            </label>
            <fieldset className="collaborators-field">
              <legend>Соисполнители</legend>
              <div className="collaborator-chips">
                {state.employees
                  .filter(
                    (e) =>
                      e.id !==
                      (task.ownerId || (task.owner === 'Я' ? 'me' : '')),
                  )
                  .map((e) => (
                    <label className="check-label" key={e.id}>
                      <input
                        type="checkbox"
                        checked={task.collaboratorIds?.includes(e.id) || false}
                        onChange={(event) =>
                          edit(
                            {
                              collaboratorIds: event.target.checked
                                ? [...(task.collaboratorIds || []), e.id]
                                : (task.collaboratorIds || []).filter(
                                    (id) => id !== e.id,
                                  ),
                            },
                            `${event.target.checked ? 'Добавлен' : 'Удален'} соисполнитель: ${e.name}`,
                          )
                        }
                      />
                      {e.name}
                    </label>
                  ))}
              </div>
            </fieldset>
          </div>
          <div className="task-header-stats" aria-label="Статистика задачи">
            <div>
              <span>KPI · принято</span>
              <strong>
                {money(
                  state.results
                    .filter(
                      (r) => r.taskId === task.id && r.status === 'Подтвержден',
                    )
                    .reduce((sum, r) => sum + totalBonus(r), 0),
                )}
              </strong>
            </div>
            <div>
              <span>Подзадачи</span>
              <strong>
                {children.filter((t) => t.stage === 'Готово').length} /{' '}
                {children.length}
              </strong>
            </div>
            <div>
              <span>Комментарии</span>
              <strong>
                {
                  state.entries.filter(
                    (e) => e.taskId === task.id && e.kind === 'comment',
                  ).length
                }
              </strong>
            </div>
          </div>
          <div className="form-grid task-properties">
            <label>
              Статус
              <select
                value={task.stage}
                onChange={(e) =>
                  update((s) =>
                    changeStage(s, task.id, e.target.value as Task['stage']),
                  )
                }
              >
                {stages.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <label>
              Дедлайн
              <input
                aria-label="Дедлайн"
                type="date"
                min={task.start || undefined}
                value={task.due}
                onChange={(e) =>
                  edit(
                    { due: e.target.value },
                    `Дедлайн: ${dateLabel(e.target.value)}`,
                  )
                }
              />
            </label>
            <label>
              Приоритет
              <select
                value={task.priority}
                onChange={(e) =>
                  edit(
                    { priority: e.target.value as Task['priority'] },
                    `Приоритет: ${e.target.value}`,
                  )
                }
              >
                <option>Обычный</option>
                <option>Высокий</option>
              </select>
            </label>
          </div>
        </header>
        <div className="task-body">
          <label>
            Описание
            <textarea
              key={'description' + task.id}
              defaultValue={task.description}
              placeholder="Что нужно сделать?"
              onBlur={(e) => {
                if (e.target.value !== task.description)
                  edit(
                    { description: e.target.value },
                    `Описание изменено. Было: «${task.description}». Стало: «${e.target.value}».`,
                  );
              }}
            />
          </label>
          <TaskExtras state={state} task={task} update={update} edit={edit} />
          <h3>
            Подзадачи{' '}
            <span className="muted">
              {children.filter((t) => t.stage === 'Готово').length}/
              {children.length}
            </span>
          </h3>
          {children.map((t) => (
            <div className="subtask" key={t.id}>
              <button
                aria-label={`Завершить: ${t.title}`}
                className={'check ' + (t.stage === 'Готово' ? 'checked' : '')}
                onClick={() =>
                  update((s) =>
                    changeStage(
                      s,
                      t.id,
                      t.stage === 'Готово' ? 'Входящие' : 'На проверке',
                    ),
                  )
                }
              >
                {t.stage === 'Готово' && <Check size={13} />}
              </button>
              <button className="text-button" onClick={() => openTask(t.id)}>
                {t.title}
              </button>
            </div>
          ))}
          <form
            className="inline-form"
            onSubmit={(e) => {
              e.preventDefault();
              const form = e.currentTarget;
              const title = String(new FormData(form).get('title')).trim();
              if (!title) return;
              update((s) => ({
                ...s,
                tasks: [
                  ...s.tasks,
                  {
                    id: uid(),
                    title,
                    description: '',
                    projectId: task.projectId,
                    parentId: task.id,
                    owner: task.owner,
                    due: '',
                    priority: 'Обычный',
                    stage: 'Входящие',
                    createdAt: now(),
                  },
                ],
                entries: [
                  ...s.entries,
                  {
                    id: uid(),
                    taskId: task.id,
                    text: `Добавлена подзадача: ${title}`,
                    kind: 'event',
                    at: now(),
                  },
                ],
              }));
              form.reset();
            }}
          >
            <input
              name="title"
              aria-label="Новая подзадача"
              placeholder="Добавить подзадачу"
              required
              maxLength={240}
            />
            <button className="icon-button" aria-label="Добавить подзадачу">
              <Plus size={20} />
            </button>
          </form>
          <h3>
            Вложения <Link2 size={15} />
          </h3>
          {state.attachments
            .filter((a) => a.taskId === task.id)
            .map((a) => (
              <a
                className="attachment"
                key={a.id}
                href={a.url}
                target="_blank"
                rel="noopener noreferrer"
              >
                {a.title}
                <ExternalLink size={14} />
              </a>
            ))}
          <form
            className="inline-form"
            onSubmit={(e) => {
              e.preventDefault();
              const form = e.currentTarget;
              const url = String(new FormData(form).get('url')).trim();
              try {
                const parsed = new URL(url);
                if (
                  parsed.protocol !== 'https:' ||
                  !['drive.google.com', 'docs.google.com'].includes(
                    parsed.hostname,
                  )
                )
                  throw new Error();
                update((s) => ({
                  ...s,
                  attachments: [
                    ...s.attachments,
                    {
                      id: uid(),
                      taskId: task.id,
                      title: 'Файл на Google Диске',
                      url,
                    },
                  ],
                  entries: [
                    ...s.entries,
                    {
                      id: uid(),
                      taskId: task.id,
                      text: 'Добавлено вложение Google Диска',
                      kind: 'event',
                      at: now(),
                    },
                  ],
                }));
                setError('');
                form.reset();
              } catch {
                setError(
                  'Нужна HTTPS-ссылка на drive.google.com или docs.google.com.',
                );
              }
            }}
          >
            <input
              type="url"
              name="url"
              aria-label="Ссылка Google Диска"
              placeholder="Ссылка на Google Диск"
              required
            />
            <button className="icon-button" aria-label="Прикрепить ссылку">
              <Plus size={20} />
            </button>
          </form>
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          <small className="muted">
            Доступ к файлу выдается на Google Диске.
          </small>
          <div className="segmented detail-tabs">
            <button
              aria-pressed={tab === 'comment'}
              onClick={() => setTab('comment')}
            >
              Обсуждение
            </button>
            <button
              aria-pressed={tab === 'event'}
              onClick={() => setTab('event')}
            >
              История
            </button>
          </div>
          <div className="comments">
            {state.entries
              .filter((e) => e.taskId === task.id && e.kind === tab)
              .map((e) => (
                <div key={e.id} className="comment">
                  <span className="avatar small">Я</span>
                  <div>
                    <small>
                      Я · {dateLabel(e.at)} ·{' '}
                      {new Date(e.at).toLocaleTimeString('ru-RU', {
                        hour: '2-digit',
                        minute: '2-digit',
                        timeZone: 'Europe/Moscow',
                      })}
                    </small>
                    <p>{e.text}</p>
                  </div>
                </div>
              ))}
            {!state.entries.some(
              (e) => e.taskId === task.id && e.kind === tab,
            ) && (
              <p className="muted">
                {tab === 'comment'
                  ? 'Начните обсуждение задачи'
                  : 'Здесь появятся изменения задачи'}
              </p>
            )}
          </div>
          {tab === 'comment' && (
            <form
              className="inline-form"
              onSubmit={(e) => {
                e.preventDefault();
                const form = e.currentTarget;
                const text = String(new FormData(form).get('text')).trim();
                if (!text) return;
                update((s) => ({
                  ...s,
                  entries: [
                    ...s.entries,
                    {
                      id: uid(),
                      taskId: task.id,
                      text,
                      kind: 'comment',
                      at: now(),
                    },
                  ],
                }));
                form.reset();
              }}
            >
              <input
                name="text"
                aria-label="Комментарий"
                placeholder="Написать комментарий…"
                maxLength={5000}
                required
              />
              <button
                className="icon-button blue"
                aria-label="Отправить комментарий"
              >
                <Send size={18} />
              </button>
            </form>
          )}
        </div>
      </div>
    </Modal>
  );
}
