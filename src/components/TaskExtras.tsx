import { useState } from 'react';
import type { State, Task } from '../lib/model';
import { changeStage, dateLabel, now, uid } from '../lib/model';
import { money, totalBonus } from '../lib/business';
import type { Update } from './TaskDetail';
export default function TaskExtras({
  state,
  task,
  update,
  edit,
}: {
  state: State;
  task: Task;
  update: Update;
  edit: (patch: Partial<Task>, text: string) => void;
}) {
  const [returning, setReturning] = useState(false);
  return (
    <>
      <div className="task-workflow">
        <span>
          {task.stage === 'На проверке'
            ? 'Сдано сотрудником · ожидает приемки'
            : task.stage === 'Готово'
              ? 'Результат принят'
              : 'Работа над задачей'}
        </span>
        <div className="button-row">
          {!['На проверке', 'Готово'].includes(task.stage) && (
            <button
              className="primary"
              onClick={() =>
                update((s) => changeStage(s, task.id, 'На проверке'))
              }
            >
              Сдать на проверку
            </button>
          )}
          {task.stage === 'На проверке' && (
            <>
              <button
                className="primary"
                onClick={() => update((s) => changeStage(s, task.id, 'Готово'))}
              >
                Принять задачу
              </button>
              <button className="secondary" onClick={() => setReturning(true)}>
                Вернуть с комментарием
              </button>
            </>
          )}
        </div>
        {task.submittedAt && (
          <small>
            Сдано: {dateLabel(task.submittedAt)}
            {task.closedAt ? ' · Принято: ' + dateLabel(task.closedAt) : ''}
          </small>
        )}
        {returning && (
          <form
            className="inline-form"
            onSubmit={(e) => {
              e.preventDefault();
              const text = String(
                new FormData(e.currentTarget).get('reason'),
              ).trim();
              if (!text) return;
              update((s) => {
                const next = changeStage(s, task.id, 'В работе');
                return {
                  ...next,
                  entries: [
                    ...next.entries,
                    {
                      id: uid(),
                      taskId: task.id,
                      text: 'Возврат: ' + text,
                      at: now(),
                      kind: 'comment',
                    },
                  ],
                };
              });
              setReturning(false);
            }}
          >
            <input
              name="reason"
              aria-label="Причина возврата"
              placeholder="Что нужно доработать?"
              required
            />
            <button className="secondary">Вернуть задачу</button>
          </form>
        )}
      </div>
      <div className="form-grid spaced">
        <label>
          Начало
          <input
            type="date"
            aria-label="Начало задачи"
            value={task.start || ''}
            max={task.due || undefined}
            onChange={(e) =>
              edit(
                { start: e.target.value },
                `Начало задачи: ${e.target.value || 'не задано'}`,
              )
            }
          />
        </label>
        <label>
          Метки через запятую
          <input
            aria-label="Метки"
            defaultValue={task.tags?.join(', ')}
            placeholder="PR, срочно, партнеры"
            onBlur={(e) => {
              const tags = [
                ...new Set(
                  e.target.value
                    .split(',')
                    .map((t) => t.trim())
                    .filter(Boolean),
                ),
              ];
              if (JSON.stringify(tags) !== JSON.stringify(task.tags || []))
                edit({ tags }, 'Метки: ' + tags.join(', '));
            }}
          />
        </label>
      </div>
      <label className="spaced">
        Критерии приемки
        <textarea
          defaultValue={task.acceptance || ''}
          placeholder="Какой результат нужно принести?"
          onBlur={(e) => {
            if (e.target.value !== (task.acceptance || ''))
              edit(
                { acceptance: e.target.value },
                `Критерии приемки: «${task.acceptance || ''}» → «${e.target.value}»`,
              );
          }}
        />
      </label>
      <fieldset className="spaced">
        <legend>Соисполнители</legend>
        <div className="form-grid">
          {state.employees
            .filter((e) => e.id !== task.ownerId)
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
      <details className="spaced">
        <summary>Бонусы по задаче</summary>
        {state.results
          .filter((r) => r.taskId === task.id)
          .map((r) => (
            <div className="source-row" key={r.id}>
              <span>
                {r.title}
                <small>{r.status}</small>
              </span>
              <b>{money(totalBonus(r))}</b>
            </div>
          ))}
        {!state.results.some((r) => r.taskId === task.id) && (
          <p className="footnote">
            Свяжи результат KPI с этой задачей при подаче на приемку. Здесь
            отображается то же начисление, без повторного учета.
          </p>
        )}
      </details>
    </>
  );
}
