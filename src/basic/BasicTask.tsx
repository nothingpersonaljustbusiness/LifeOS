import { useState } from 'react';
import {
  AlignLeft,
  History,
  CalendarDays,
  UserRound,
  Columns3,
  Check,
} from 'lucide-react';
import Modal from '../components/Modal';
import { changeStage, type State, type Task } from '../lib/model';
import { editTask, lists, listStage } from './taskActions';
import type { Update } from '../components/TaskDetail';

export default function BasicTask({
  task,
  state,
  update,
  close,
}: {
  task: Task;
  state: State;
  update: Update;
  close: () => void;
}) {
  const [editing, setEditing] = useState(!task.description);
  const [draft, setDraft] = useState(task.description);
  const entries = state.entries
    .filter((e) => e.taskId === task.id)
    .slice()
    .reverse();
  return (
    <Modal title="Карточка задачи" close={close}>
      <div className="basic-task-head">
        <span className="task-location">
          {state.projects.find((p) => p.id === task.projectId)?.title} /{' '}
          {lists.find((l) => l.stage === listStage(task.stage))?.title}
        </span>
        <textarea
          className="basic-task-title"
          rows={2}
          aria-label="Название задачи"
          defaultValue={task.title}
          maxLength={240}
          onBlur={(e) => {
            if (e.target.value.trim())
              update((s) => editTask(s, task.id, { title: e.target.value }));
            else e.target.value = task.title;
          }}
        />
        <div className="basic-properties">
          <label>
            <span>
              <UserRound size={15} />
              Ответственный
            </span>
            <select
              aria-label="Ответственный"
              value={task.ownerId || (task.owner === 'Я' ? 'me' : '')}
              onChange={(e) =>
                update((s) =>
                  editTask(s, task.id, {
                    ownerId: e.target.value || undefined,
                  }),
                )
              }
            >
              <option value="">Не назначен</option>
              {state.employees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>
              <CalendarDays size={15} />
              Дедлайн
            </span>
            <input
              aria-label="Дедлайн"
              type="date"
              value={task.due}
              onChange={(e) =>
                update((s) => editTask(s, task.id, { due: e.target.value }))
              }
            />
          </label>
          <label>
            <span>
              <Columns3 size={15} />
              Колонка
            </span>
            <select
              aria-label="Колонка"
              value={listStage(task.stage)}
              onChange={(e) =>
                update((s) =>
                  changeStage(s, task.id, e.target.value as Task['stage']),
                )
              }
            >
              {lists.map((l) => (
                <option key={l.stage} value={l.stage}>
                  {l.title}
                </option>
              ))}
            </select>
          </label>
        </div>
        {task.stage === 'На проверке' && (
          <p className="basic-legacy-note">
            Задача сдана на проверку. Исходный статус сохранен.
          </p>
        )}
      </div>
      <div className="basic-task-body">
        <section>
          <div className="basic-section-heading">
            <h3>
              <AlignLeft size={20} />
              Описание
            </h3>
            {!editing && (
              <button
                className="basic-secondary"
                onClick={() => {
                  setDraft(task.description);
                  setEditing(true);
                }}
              >
                Изменить
              </button>
            )}
          </div>
          {editing ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                update((s) => editTask(s, task.id, { description: draft }));
                setEditing(false);
              }}
            >
              <textarea
                className="description-editor"
                aria-label="Описание"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Что нужно сделать? Какой результат ожидается?"
                rows={6}
              />
              <div className="basic-form-actions">
                <button className="basic-primary">Сохранить описание</button>
                <button
                  type="button"
                  className="basic-text"
                  onClick={() => {
                    setDraft(task.description);
                    setEditing(false);
                  }}
                >
                  Отмена
                </button>
              </div>
            </form>
          ) : (
            <button
              className={
                'description-preview ' + (!task.description ? 'empty' : '')
              }
              onClick={() => {
                setDraft(task.description);
                setEditing(true);
              }}
            >
              {task.description || 'Добавить описание задачи…'}
            </button>
          )}
        </section>
        <section className="basic-history">
          <div className="basic-section-heading">
            <h3>
              <History size={20} />
              История
            </h3>
            <span className="basic-count">{entries.length}</span>
          </div>
          {entries.length ? (
            entries.map((entry) => (
              <article className="history-entry" key={entry.id}>
                <span className="history-avatar">Я</span>
                <div>
                  <div className="history-meta">
                    <b>Я</b>
                    <time>
                      {new Date(entry.at).toLocaleString('ru-RU', {
                        day: 'numeric',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                        timeZone: 'Europe/Moscow',
                      })}
                    </time>
                  </div>
                  <p>{entry.text}</p>
                </div>
              </article>
            ))
          ) : (
            <p className="basic-empty">
              Изменения задачи появятся здесь автоматически.
            </p>
          )}
        </section>
        <div className="basic-save-note">
          <Check size={14} />
          Изменения полей сохраняются автоматически
        </div>
      </div>
    </Modal>
  );
}
