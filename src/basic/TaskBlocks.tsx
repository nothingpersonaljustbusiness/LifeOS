import { useState } from 'react';
import {
  Plus,
  Paperclip,
  Link2,
  ListChecks,
  Tag,
  TextCursorInput,
  X,
} from 'lucide-react';
import { now, uid, type Task, type State } from '../lib/model';
import type { Update } from '../components/TaskDetail';
import PropertyPicker from './PropertyPicker';
import { ResourceAdder, ResourceList } from './Resources';
import './extensions.css';
export default function TaskBlocks({
  task,
  state,
  update,
}: {
  task: Task;
  state: State;
  update: Update;
}) {
  const [adding, setAdding] = useState<'file' | 'link' | 'field' | null>(null);
  const resources = (state.resources || []).filter((r) => r.taskId === task.id),
    items = task.checklist || [];
  function patch(values: Partial<Task>, text: string) {
    update((s) => ({
      ...s,
      tasks: s.tasks.map((t) => (t.id === task.id ? { ...t, ...values } : t)),
      entries: [
        ...s.entries,
        { id: uid(), taskId: task.id, text, kind: 'event', at: now() },
      ],
    }));
  }
  function block(kind: 'checklist' | 'tags') {
    if (!task.blocks?.includes(kind))
      patch(
        { blocks: [...(task.blocks || []), kind] },
        `Добавлен блок: ${kind === 'tags' ? 'Метки' : 'Чек-лист'}`,
      );
  }
  return (
    <div className="task-blocks">
      <PropertyPicker
        label="Добавить в карточку"
        value={
          <>
            <Plus size={14} />
            <span>Добавить</span>
          </>
        }
      >
        {(close) => (
          <div className="property-options">
            {[
              { id: 'file', label: 'Файл', icon: <Paperclip size={15} /> },
              { id: 'link', label: 'Ссылка', icon: <Link2 size={15} /> },
              {
                id: 'checklist',
                label: 'Чек-лист',
                icon: <ListChecks size={15} />,
              },
              { id: 'tags', label: 'Метки', icon: <Tag size={15} /> },
              {
                id: 'field',
                label: 'Своё поле',
                icon: <TextCursorInput size={15} />,
              },
            ].map((o) => (
              <button
                key={o.id}
                className="property-option"
                onClick={() => {
                  close();
                  if (o.id === 'checklist' || o.id === 'tags') block(o.id);
                  else setAdding(o.id as 'file' | 'link' | 'field');
                }}
              >
                {o.icon}
                <span>{o.label}</span>
              </button>
            ))}
          </div>
        )}
      </PropertyPicker>
      {(adding === 'file' || adding === 'link') && (
        <ResourceAdder
          kind={adding}
          projectId={task.projectId}
          taskId={task.id}
          update={update}
          close={() => setAdding(null)}
        />
      )}
      {adding === 'field' && (
        <form
          className="extension-inline-form"
          onSubmit={(e) => {
            e.preventDefault();
            const label = String(
              new FormData(e.currentTarget).get('label'),
            ).trim();
            if (!label) return;
            patch(
              {
                extraFields: [
                  ...(task.extraFields || []),
                  { id: uid(), label, value: '' },
                ],
              },
              'Добавлено поле: ' + label,
            );
            setAdding(null);
          }}
        >
          <input
            autoFocus
            name="label"
            aria-label="Название нового поля"
            placeholder="Например, ожидаемый результат"
            required
            maxLength={80}
          />
          <button className="basic-primary">Добавить поле</button>
          <button
            type="button"
            onClick={() => setAdding(null)}
            aria-label="Отмена добавления поля"
          >
            <X size={14} />
          </button>
        </form>
      )}
      {!!resources.length && (
        <section className="extra-block">
          <h3>
            <Paperclip size={15} />
            Вложения <small>{resources.length}</small>
          </h3>
          <ResourceList resources={resources} state={state} update={update} />
        </section>
      )}
      {(task.blocks?.includes('checklist') || items.length > 0) && (
        <section className="extra-block">
          <h3>
            <ListChecks size={15} />
            Чек-лист{' '}
            <small>
              {items.filter((i) => i.done).length}/{items.length}
            </small>
            {!items.length && (
              <button
                aria-label="Убрать чек-лист"
                onClick={() =>
                  patch(
                    { blocks: task.blocks?.filter((b) => b !== 'checklist') },
                    'Убран пустой чек-лист',
                  )
                }
              >
                <X size={13} />
              </button>
            )}
          </h3>
          {!!items.length && (
            <progress
              max={items.length}
              value={items.filter((i) => i.done).length}
              aria-label="Выполнение чек-листа"
            />
          )}
          {items.map((item) => (
            <div className="checklist-row" key={item.id}>
              <label>
                <input
                  type="checkbox"
                  checked={item.done}
                  onChange={() =>
                    patch(
                      {
                        checklist: items.map((i) =>
                          i.id === item.id ? { ...i, done: !i.done } : i,
                        ),
                      },
                      `${item.done ? 'Возвращён' : 'Выполнен'} пункт: ${item.text}`,
                    )
                  }
                />
                <span className={item.done ? 'checked' : ''}>{item.text}</span>
              </label>
              <button
                aria-label={'Удалить пункт: ' + item.text}
                onClick={() =>
                  patch(
                    { checklist: items.filter((i) => i.id !== item.id) },
                    'Удалён пункт: ' + item.text,
                  )
                }
              >
                <X size={13} />
              </button>
            </div>
          ))}
          <form
            className="extension-inline-form"
            onSubmit={(e) => {
              e.preventDefault();
              const form = e.currentTarget,
                text = String(new FormData(form).get('text')).trim();
              if (!text) return;
              patch(
                { checklist: [...items, { id: uid(), text, done: false }] },
                'Добавлен пункт: ' + text,
              );
              form.reset();
            }}
          >
            <input
              name="text"
              aria-label="Новый пункт чек-листа"
              placeholder="Добавить пункт…"
              required
              maxLength={240}
            />
            <button aria-label="Добавить пункт">
              <Plus size={16} />
            </button>
          </form>
        </section>
      )}
      {(task.blocks?.includes('tags') || !!task.tags?.length) && (
        <section className="extra-block">
          <h3>
            <Tag size={15} />
            Метки
          </h3>
          <div className="task-tags">
            {task.tags?.map((tag) => (
              <span key={tag}>
                {tag}
                <button
                  aria-label={'Убрать метку: ' + tag}
                  onClick={() =>
                    patch(
                      { tags: task.tags?.filter((t) => t !== tag) },
                      'Удалена метка: ' + tag,
                    )
                  }
                >
                  <X size={11} />
                </button>
              </span>
            ))}
          </div>
          <form
            className="extension-inline-form"
            onSubmit={(e) => {
              e.preventDefault();
              const form = e.currentTarget,
                tag = String(new FormData(form).get('tag')).trim();
              if (!tag) return;
              if (!task.tags?.includes(tag))
                patch(
                  { tags: [...(task.tags || []), tag] },
                  'Добавлена метка: ' + tag,
                );
              form.reset();
            }}
          >
            <input
              name="tag"
              aria-label="Новая метка"
              placeholder="Добавить метку…"
              required
              maxLength={40}
            />
            <button aria-label="Добавить метку">
              <Plus size={16} />
            </button>
          </form>
        </section>
      )}
      {task.extraFields?.map((field) => (
        <div className="custom-field" key={field.id}>
          <label>
            <span>{field.label}</span>
            <input
              aria-label={field.label}
              defaultValue={field.value}
              placeholder="Указать…"
              onBlur={(e) => {
                const value = e.target.value;
                if (value !== field.value)
                  patch(
                    {
                      extraFields: task.extraFields?.map((f) =>
                        f.id === field.id ? { ...f, value } : f,
                      ),
                    },
                    `${field.label}: «${field.value}» → «${value}»`,
                  );
              }}
            />
          </label>
          <button
            aria-label={'Удалить поле: ' + field.label}
            onClick={() =>
              patch(
                {
                  extraFields: task.extraFields?.filter(
                    (f) => f.id !== field.id,
                  ),
                },
                'Удалено поле: ' + field.label,
              )
            }
          >
            <X size={13} />
          </button>
        </div>
      ))}
    </div>
  );
}
