import { useLayoutEffect, useRef, useState } from 'react';
import {
  AlignLeft,
  History,
  CalendarDays,
  UserRound,
  Check,
  Circle,
  RotateCcw,
  Folder,
} from 'lucide-react';
import Modal from '../components/Modal';
import { changeStage, overdue, type State, type Task } from '../lib/model';
import { editTask, lists, validateTaskDates } from './taskActions';
import type { Update } from '../components/TaskDetail';
import './task-detail.css';
import TaskBlocks from './TaskBlocks';
import SelectProperty from './SelectProperty';
import DateProperty from './DateProperty';

export default function BasicTask({
  task,
  state,
  update,
  close,
  storageError = '',
}: {
  task: Task;
  state: State;
  update: Update;
  close: () => void;
  storageError?: string;
}) {
  const [title, setTitle] = useState(task.title);
  const titleRef = useRef<HTMLTextAreaElement>(null);
  const [editing, setEditing] = useState(false),
    [draft, setDraft] = useState(task.description);
  const [tab, setTab] = useState<'task' | 'history'>('task');
  const [discard, setDiscard] = useState(false);
  const entries = state.entries
    .filter((e) => e.taskId === task.id)
    .slice()
    .reverse();
  const owner =
    state.employees.find((e) => e.id === task.ownerId) ||
    state.employees.find((e) => e.name === task.owner);
  const project = state.projects.find((p) => p.id === task.projectId);
  const done = task.stage === 'Готово';
  const dirty =
    (title.trim() !== task.title && !!title.trim()) ||
    (editing && draft !== task.description);
  useLayoutEffect(() => {
    const el = titleRef.current;
    if (!el) return;
    const resize = () => {
      el.style.height = 'auto';
      el.style.height = el.scrollHeight + 'px';
    };
    resize();
    let width = el.clientWidth;
    const observer = new ResizeObserver(() => {
      if (el.clientWidth !== width) {
        width = el.clientWidth;
        resize();
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [title]);
  function saveTitle() {
    if (discard) return;
    const value = title.trim();
    if (value) {
      update((s) => editTask(s, task.id, { title: value }));
      setTitle(value);
    } else setTitle(task.title);
  }
  function saveDate(field: 'start' | 'due', value: string) {
    const next = { start: task.start || '', due: task.due, [field]: value };
    const error = validateTaskDates(next.start, next.due);
    if (!error) update((s) => editTask(s, task.id, next));
    return error;
  }
  function requestClose() {
    if (dirty) {
      setDiscard(true);
      return;
    }
    close();
  }
  function saveDescription() {
    update((s) => editTask(s, task.id, { description: draft }));
    setEditing(false);
  }
  return (
    <Modal title="Карточка задачи" className="task-detail" close={requestClose}>
      <div className="detail-summary">
        <div className="detail-context">
          <Folder size={13} />
          <span>{project?.title || 'Проект'}</span>
          <span className="detail-context-separator">/</span>
          <span>Задача</span>
        </div>
        <textarea
          ref={titleRef}
          className="detail-title"
          aria-label="Название задачи"
          rows={1}
          value={title}
          maxLength={240}
          onChange={(e) => setTitle(e.target.value)}
          onBlur={saveTitle}
          onKeyDown={(e) => {
            if (
              e.key === 'Enter' &&
              !e.shiftKey &&
              !e.nativeEvent.isComposing
            ) {
              e.preventDefault();
              e.currentTarget.blur();
            }
          }}
        />
        <div className="detail-actions">
          <button
            className={'detail-complete ' + (done ? 'is-complete' : '')}
            onClick={() =>
              update((s) =>
                changeStage(s, task.id, done ? 'В работе' : 'Готово'),
              )
            }
          >
            {done ? <RotateCcw size={15} /> : <Circle size={15} />}
            {done ? 'Вернуть в работу' : 'Завершить'}
          </button>
          <SelectProperty
            label="Колонка"
            tone="is-status"
            selected={task.stage}
            value={
              <>
                <span
                  className={
                    'status-dot ' +
                    (done ? 'done' : task.stage === 'Входящие' ? 'todo' : '')
                  }
                />
                <span>
                  {lists.find((l) => l.stage === task.stage)?.title ||
                    task.stage}
                </span>
              </>
            }
            options={[
              ...(!lists.some((l) => l.stage === task.stage)
                ? [{ id: task.stage, label: task.stage }]
                : []),
              ...lists.map((l) => ({
                id: l.stage,
                label: l.title,
                icon: (
                  <span
                    className={
                      'status-dot ' +
                      (l.stage === 'Готово'
                        ? 'done'
                        : l.stage === 'Входящие'
                          ? 'todo'
                          : '')
                    }
                  />
                ),
              })),
            ]}
            onChange={(value) =>
              update((s) => changeStage(s, task.id, value as Task['stage']))
            }
          />
          {done && (
            <span className="detail-done">
              <Check size={13} />
              Выполнено
            </span>
          )}
        </div>
      </div>
      {storageError && (
        <div className="detail-error" role="alert">
          {storageError}
        </div>
      )}
      {discard && (
        <div className="detail-discard" role="alert">
          <span>Есть несохранённые изменения.</span>
          <button onClick={() => setDiscard(false)}>
            Продолжить редактирование
          </button>
          <button onClick={close}>Закрыть без сохранения</button>
        </div>
      )}
      <div
        className="detail-mobile-tabs"
        role="tablist"
        aria-label="Содержимое карточки"
        onKeyDown={(event) => {
          if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key))
            return;
          event.preventDefault();
          const next =
            event.key === 'Home'
              ? 'task'
              : event.key === 'End'
                ? 'history'
                : tab === 'task'
                  ? 'history'
                  : 'task';
          setTab(next);
          document
            .getElementById(next === 'task' ? 'task-tab' : 'history-tab')
            ?.focus();
        }}
      >
        <button
          role="tab"
          aria-selected={tab === 'task'}
          tabIndex={tab === 'task' ? 0 : -1}
          aria-controls="detail-fields"
          id="task-tab"
          onClick={() => setTab('task')}
        >
          Задача
        </button>
        <button
          role="tab"
          aria-selected={tab === 'history'}
          tabIndex={tab === 'history' ? 0 : -1}
          aria-controls="detail-activity"
          id="history-tab"
          onClick={() => setTab('history')}
        >
          История <span>{entries.length}</span>
        </button>
      </div>
      <div className={'detail-columns tab-' + tab}>
        <div className="detail-main" id="detail-fields">
          <div className="detail-properties">
            <div className="detail-property">
              <span className="detail-property-label">
                <UserRound size={15} />
                Исполнитель
              </span>
              <SelectProperty
                label="Ответственный"
                search
                selected={owner?.id || ''}
                tone={!owner ? 'is-placeholder' : ''}
                value={
                  <>
                    <span
                      className={
                        'detail-person-avatar ' + (!owner ? 'unassigned' : '')
                      }
                    >
                      {owner ? (
                        owner.name
                          .split(/\s+/)
                          .slice(0, 2)
                          .map((w) => w[0])
                          .join('')
                      ) : (
                        <UserRound size={12} />
                      )}
                    </span>
                    <span>{owner?.name || 'Назначить'}</span>
                  </>
                }
                options={[
                  {
                    id: '',
                    label: 'Без исполнителя',
                    icon: (
                      <span className="detail-person-avatar unassigned">
                        <UserRound size={12} />
                      </span>
                    ),
                  },
                  ...state.employees.map((e) => ({
                    id: e.id,
                    label: e.name,
                    icon: (
                      <span className="detail-person-avatar">
                        {e.name
                          .split(/\s+/)
                          .slice(0, 2)
                          .map((w) => w[0])
                          .join('')}
                      </span>
                    ),
                  })),
                ]}
                onChange={(id) =>
                  update((s) =>
                    editTask(s, task.id, { ownerId: id || undefined }),
                  )
                }
              />
            </div>
            <div className="detail-property">
              <span className="detail-property-label">
                <CalendarDays size={15} />
                Дата начала
              </span>
              <DateProperty
                label="Дата начала"
                value={task.start || ''}
                onChange={(value) => saveDate('start', value)}
              />
            </div>
            <div className="detail-property">
              <span className="detail-property-label">
                <CalendarDays size={15} />
                Дедлайн
              </span>
              <DateProperty
                label="Дедлайн"
                value={task.due}
                overdue={overdue(task)}
                onChange={(value) => saveDate('due', value)}
              />
            </div>
          </div>
          <section className="detail-description">
            <div className="detail-section-heading">
              <h3>
                <AlignLeft size={16} />
                Описание
              </h3>
              {!editing && task.description && (
                <button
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
                  saveDescription();
                }}
              >
                <textarea
                  autoFocus
                  className="detail-description-editor"
                  aria-label="Описание"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Что нужно сделать и какой результат ожидается?"
                  rows={5}
                  onKeyDown={(e) => {
                    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                      e.preventDefault();
                      saveDescription();
                    }
                    if (e.key === 'Escape') {
                      e.preventDefault();
                      e.stopPropagation();
                      setDraft(task.description);
                      setEditing(false);
                    }
                  }}
                />
                <div className="detail-editor-actions">
                  <button className="basic-primary">Сохранить описание</button>
                  <button
                    type="button"
                    onClick={() => {
                      setDraft(task.description);
                      setEditing(false);
                    }}
                  >
                    Отмена
                  </button>
                  <span>⌘ / Ctrl + Enter</span>
                </div>
              </form>
            ) : (
              <button
                className={
                  'detail-description-text ' +
                  (!task.description ? 'is-empty' : '')
                }
                onClick={() => {
                  setDraft(task.description);
                  setEditing(true);
                }}
              >
                {task.description || 'Добавить описание…'}
              </button>
            )}
          </section>
          <TaskBlocks task={task} state={state} update={update} />
          <p className="detail-save-note">
            <Check size={12} />
            Поля сохраняются автоматически
          </p>
        </div>
        <section
          className="detail-activity"
          id="detail-activity"
          aria-label="История задачи"
        >
          <div className="detail-section-heading">
            <h3>
              <History size={16} />
              История
            </h3>
            <span className="detail-activity-count">{entries.length}</span>
          </div>
          {entries.length ? (
            <div className="detail-timeline">
              {entries.map((entry) => (
                <article className="history-entry" key={entry.id}>
                  <span
                    className={
                      'detail-timeline-dot ' +
                      (entry.kind === 'comment' ? 'is-comment' : '')
                    }
                  />
                  <div>
                    <time dateTime={entry.at}>
                      {new Date(entry.at).toLocaleString('ru-RU', {
                        day: 'numeric',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                        timeZone: 'Europe/Moscow',
                      })}
                    </time>
                    {entry.text.length > 180 ? (
                      <details>
                        <summary>
                          {entry.kind === 'comment'
                            ? 'Комментарий'
                            : 'Изменение задачи'}
                          <span>Показать текст</span>
                        </summary>
                        <p>{entry.text}</p>
                      </details>
                    ) : (
                      <p>{entry.text}</p>
                    )}
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="detail-history-empty">
              <History size={24} />
              <p>Пока без изменений</p>
              <span>Здесь появятся изменения полей и статуса.</span>
            </div>
          )}
        </section>
      </div>
    </Modal>
  );
}
