import {
  changeStage,
  now,
  uid,
  type Stage,
  type State,
  type Task,
} from '../lib/model';
export const lists = [
  { title: 'Нужно сделать', stage: 'Входящие' },
  { title: 'В работе', stage: 'В работе' },
  { title: 'Готово', stage: 'Готово' },
] as const;
export type ListStage = (typeof lists)[number]['stage'];
export function listStage(stage: Stage): ListStage {
  if (stage === 'Готово') return 'Готово';
  if (stage === 'В работе' || stage === 'На проверке') return 'В работе';
  return 'Входящие';
}
export function moveTask(
  state: State,
  id: string,
  target: ListStage,
  beforeId?: string,
): State {
  if (id === beforeId) return state;
  const task = state.tasks.find((t) => t.id === id);
  if (!task) return state;
  // Regroup legacy stages visually without rewriting them when moving in the same list.
  const next =
    listStage(task.stage) === target ? state : changeStage(state, id, target);
  const moved = next.tasks.find((t) => t.id === id)!;
  const tasks = next.tasks.filter((t) => t.id !== id);
  const position = beforeId ? tasks.findIndex((t) => t.id === beforeId) : -1;
  if (position >= 0) tasks.splice(position, 0, moved);
  else tasks.push(moved);
  return { ...next, tasks };
}
/** Calendar dates are local YYYY-MM-DD values; avoid timezone conversion. */
export function validateTaskDates(start?: string, due?: string): string {
  function valid(value: string) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(`${value}T00:00:00Z`);
    return (
      !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
    );
  }
  if (start && !valid(start)) return 'Укажите корректную дату начала.';
  if (due && !valid(due)) return 'Укажите корректный дедлайн.';
  if (start && due && start > due)
    return 'Дата начала не может быть позже дедлайна.';
  return '';
}

export function editTask(
  state: State,
  id: string,
  patch: Partial<
    Pick<Task, 'title' | 'description' | 'start' | 'due' | 'ownerId'>
  >,
): State {
  const current = state.tasks.find((t) => t.id === id);
  if (!current) return state;
  const next = { ...current, ...patch };
  if (Object.hasOwn(patch, 'start')) next.start = patch.start || undefined;
  const datesChanged =
    (next.start || '') !== (current.start || '') || next.due !== current.due;
  // Existing invalid dates must not block unrelated edits to legacy tasks.
  if (datesChanged && validateTaskDates(next.start, next.due)) return state;
  const messages: string[] = [];
  if (patch.title !== undefined) {
    next.title = patch.title.trim();
    if (!next.title) return state;
    if (next.title !== current.title)
      messages.push(`Название: «${current.title}» → «${next.title}»`);
  }
  if (
    patch.description !== undefined &&
    patch.description !== current.description
  )
    messages.push(
      `Описание изменено. Было: «${current.description}». Стало: «${patch.description}».`,
    );
  if ((next.start || '') !== (current.start || ''))
    messages.push(
      `Дата начала: ${current.start || 'не задана'} → ${next.start || 'не задана'}`,
    );
  if (patch.due !== undefined && patch.due !== current.due)
    messages.push(
      `Дедлайн: ${current.due || 'без срока'} → ${patch.due || 'без срока'}`,
    );
  if (Object.hasOwn(patch, 'ownerId')) {
    const owner = state.employees.find((e) => e.id === patch.ownerId);
    next.ownerId = owner?.id;
    next.owner = owner?.name || '';
    if (next.ownerId !== current.ownerId || next.owner !== current.owner)
      messages.push(
        `Ответственный: ${current.owner || 'не назначен'} → ${next.owner || 'не назначен'}`,
      );
  }
  if (!messages.length) return state;
  return {
    ...state,
    tasks: state.tasks.map((t) => (t.id === id ? next : t)),
    entries: [
      ...state.entries,
      ...messages.map((text) => ({
        id: uid(),
        taskId: id,
        text,
        kind: 'event' as const,
        at: now(),
      })),
    ],
  };
}
export function addTask(
  state: State,
  title: string,
  projectId: string,
  stage: ListStage,
): State {
  if (!title.trim() || !state.projects.some((p) => p.id === projectId))
    return state;
  const task: Task = {
    id: uid(),
    title: title.trim(),
    description: '',
    projectId,
    stage,
    owner: '',
    due: '',
    priority: 'Обычный',
    createdAt: now(),
    ...(stage === 'Готово' ? { closedAt: now() } : {}),
  };
  return {
    ...state,
    tasks: [...state.tasks, task],
    entries: [
      ...state.entries,
      {
        id: uid(),
        taskId: task.id,
        text: 'Создана задача',
        kind: 'event',
        at: now(),
      },
    ],
  };
}
