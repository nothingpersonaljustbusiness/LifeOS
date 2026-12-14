import type { Task } from './client';
export interface FlowEvent {
  id: string;
  task_id: string;
  project_id: string;
  kind: 'created' | 'completed' | 'reopened';
  at: string;
  actor_id: string | null;
  owner_id: string | null;
  started_at: string | null;
  task_created_at: string;
  direction?: string;
}
const dayKey = (at: string) =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Moscow' }).format(
    new Date(at),
  );
const median = (values: number[]) => {
  if (!values.length) return null;
  const a = values.slice().sort((a, b) => a - b),
    n = a.length;
  return n % 2 ? a[(n - 1) / 2] : (a[n / 2 - 1] + a[n / 2]) / 2;
};
export function flowStats(
  events: FlowEvent[],
  tasks: Task[],
  days: number,
  person = '',
  now = new Date(),
  direction = '*',
) {
  const today = dayKey(now.toISOString()),
    end = new Date(today + 'T00:00:00+03:00').getTime() + 86400000,
    start = end - days * 86400000;
  const within = events.filter(
    (e) => Date.parse(e.at) >= start && Date.parse(e.at) <= now.getTime(),
  );
  const created = within.filter(
    (e) =>
      e.kind === 'created' &&
      (direction === '*' || (e.direction || '') === direction) &&
      (!person || e.actor_id === person),
  );
  const completed = Array.from(
    new Map(
      within
        .filter((e) => e.kind === 'completed')
        .sort((a, b) => a.at.localeCompare(b.at))
        .map((e) => [e.task_id, e]),
    ).values(),
  ).filter(
    (e) =>
      (!person || e.owner_id === person) &&
      (direction === '*' || (e.direction || '') === direction),
  );
  const cycles = completed
    .filter((e) => e.started_at && Date.parse(e.at) >= Date.parse(e.started_at))
    .map((e) => (Date.parse(e.at) - Date.parse(e.started_at!)) / 86400000);
  const lead = completed
    .filter((e) => Date.parse(e.at) >= Date.parse(e.task_created_at))
    .map((e) => (Date.parse(e.at) - Date.parse(e.task_created_at)) / 86400000);
  const wip = tasks.filter(
    (t) =>
      ['doing', 'review'].includes(t.status) &&
      (direction === '*' || (t.direction || '') === direction) &&
      (!person || t.owner_id === person),
  );
  const ages = wip
    .filter((t) => t.started_at && Date.parse(t.started_at) <= now.getTime())
    .map((t) => (now.getTime() - Date.parse(t.started_at!)) / 86400000);
  const bars = Array.from({ length: days }, (_, i) => {
    const day = dayKey(new Date(start + i * 86400000).toISOString());
    return {
      day,
      created: created.filter((e) => dayKey(e.at) === day).length,
      completed: completed.filter((e) => dayKey(e.at) === day).length,
    };
  });
  return {
    created: created.length,
    completed: completed.length,
    rate: created.length / days,
    regularity: (bars.filter((b) => b.created > 0).length / days) * 100,
    cycle: median(cycles),
    cycleSamples: cycles.length,
    lead: median(lead),
    wip: wip.length,
    age: median(ages),
    bars,
  };
}
