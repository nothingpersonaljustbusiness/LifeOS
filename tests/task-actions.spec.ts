import { test, expect } from '@playwright/test';
import { seed } from '../src/lib/model';
import { editTask, validateTaskDates } from '../src/basic/taskActions';

test('date edits are logged, persist together and keep unrelated task data', () => {
  const state = seed();
  const task = state.tasks[0];
  task.tags = ['PR'];
  task.collaboratorIds = ['smm1', 'smm2'];
  task.acceptance = 'Публикация вышла';
  const original = structuredClone(state);
  const changed = editTask(state, task.id, {
    start: '2027-02-01',
    due: '2027-02-10',
  });
  expect(changed.tasks[0]).toEqual({
    ...task,
    start: '2027-02-01',
    due: '2027-02-10',
  });
  expect(
    changed.entries.slice(state.entries.length).map((e) => e.text),
  ).toEqual([
    'Дата начала: не задана → 2027-02-01',
    `Дедлайн: ${task.due} → 2027-02-10`,
  ]);
  expect(changed.tasks.slice(1)).toEqual(state.tasks.slice(1));
  expect(changed.employees).toBe(state.employees);
  expect(changed.results).toBe(state.results);
  expect(state).toEqual(original);
  expect(
    editTask(changed, task.id, { start: '2027-02-01', due: '2027-02-10' }),
  ).toBe(changed);
  const cleared = editTask(changed, task.id, { start: '', due: '' });
  expect(cleared.tasks[0].start).toBeUndefined();
  expect(cleared.tasks[0].due).toBe('');
  expect(cleared.entries.slice(-2).map((e) => e.text)).toEqual([
    'Дата начала: 2027-02-01 → не задана',
    'Дедлайн: 2027-02-10 → без срока',
  ]);
});

test('invalid calendar ranges are rejected without blocking legacy title edits', () => {
  expect(validateTaskDates('', '')).toBe('');
  expect(validateTaskDates(undefined, '2028-02-29')).toBe('');
  expect(validateTaskDates('2027-02-10', '2027-02-10')).toBe('');
  expect(validateTaskDates('2027-02-10', '')).toBe('');
  expect(validateTaskDates('2027-02-30', '')).not.toBe('');
  expect(validateTaskDates('', '2027-02-29')).not.toBe('');
  expect(validateTaskDates('2027-2-1', '')).not.toBe('');
  expect(validateTaskDates('2027-03-01', '2027-02-28')).toBe(
    'Дата начала не может быть позже дедлайна.',
  );
  const state = seed();
  const task = state.tasks[0];
  task.start = '2027-04-01';
  task.due = '2027-03-01';
  expect(
    editTask(state, task.id, { title: 'Исправленное название' }).tasks[0].title,
  ).toBe('Исправленное название');
  expect(editTask(state, task.id, { start: '2027-05-01' })).toBe(state);
  const fixed = editTask(state, task.id, { start: '2027-02-01' });
  expect(fixed.tasks[0].start).toBe('2027-02-01');
});
