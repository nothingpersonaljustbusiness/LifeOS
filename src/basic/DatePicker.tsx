import { useLayoutEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { dateKey } from '../lib/model';
import './date-picker.css';

type Props = {
  value: string;
  onSelect: (value: string) => void;
  label: string;
};

const weekdays = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
function parse(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T12:00:00Z`);
  return !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
    ? date
    : null;
}
function iso(date: Date) {
  return date.toISOString().split('T')[0];
}
function display(value: string) {
  return parse(value) ? value.split('-').reverse().join('.') : '';
}
function addDays(value: string, days: number) {
  const date = parse(value)!;
  date.setUTCDate(date.getUTCDate() + days);
  return iso(date);
}
function firstOfMonth(value: string) {
  return `${value.slice(0, 7)}-01`;
}
function changeMonth(value: string, offset: number) {
  const date = parse(value)!;
  const day = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() + offset);
  const nextMonth = new Date(date);
  nextMonth.setUTCMonth(nextMonth.getUTCMonth() + 1);
  nextMonth.setUTCDate(0);
  date.setUTCDate(Math.min(day, nextMonth.getUTCDate()));
  return iso(date);
}
function readable(value: string) {
  const date = parse(value);
  if (!date) return value;
  return date.toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

/** Calendar contents only. The parent owns the popup and decides when to close it. */
export default function DatePicker({ value, onSelect, label }: Props) {
  const today = dateKey();
  const initial = parse(value) ? value : today;
  const [month, setMonth] = useState(firstOfMonth(initial));
  const [focused, setFocused] = useState(initial);
  const [input, setInput] = useState(display(value));
  const [error, setError] = useState('');
  const root = useRef<HTMLDivElement>(null);
  const focusRequested = useRef(false);
  const first = parse(month)!;
  const offset = (first.getUTCDay() + 6) % 7;
  const firstCell = addDays(month, -offset);
  const days = Array.from({ length: 42 }, (_, i) => addDays(firstCell, i));
  const title = first.toLocaleDateString('ru-RU', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });

  useLayoutEffect(() => {
    if (!focusRequested.current) return;
    root.current
      ?.querySelector<HTMLButtonElement>(`[data-date="${focused}"]`)
      ?.focus();
    focusRequested.current = false;
  }, [focused, month]);

  function choose(next: string) {
    setInput(display(next));
    setError('');
    if (next) {
      setFocused(next);
      setMonth(firstOfMonth(next));
    }
    onSelect(next);
  }
  function moveMonth(offset: number) {
    const next = changeMonth(month, offset);
    if (next.length !== 10 || next.startsWith('0000')) return;
    setMonth(firstOfMonth(next));
    // Keep a reachable calendar day in the newly displayed month without stealing focus.
    setFocused(firstOfMonth(next));
  }
  function saveInput() {
    const trimmed = input.trim();
    if (!trimmed) {
      choose('');
      return;
    }
    const match = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(trimmed);
    const next = match
      ? `${match[3]}-${match[2].padStart(2, '0')}-${match[1].padStart(2, '0')}`
      : '';
    if (!parse(next) || next.startsWith('0000')) {
      setError('Введите существующую дату в формате ДД.ММ.ГГГГ.');
      return;
    }
    choose(next);
  }
  return (
    <div className="date-picker" ref={root}>
      <div className="date-picker-shortcuts">
        <button type="button" onClick={() => choose(today)}>
          Сегодня
        </button>
        <button type="button" onClick={() => choose(addDays(today, 1))}>
          Завтра
        </button>
      </div>
      <div className="date-picker-month">
        <button
          type="button"
          aria-label="Предыдущий месяц"
          onClick={() => moveMonth(-1)}
        >
          <ChevronLeft size={17} />
        </button>
        <span aria-live="polite">{title}</span>
        <button
          type="button"
          aria-label="Следующий месяц"
          onClick={() => moveMonth(1)}
        >
          <ChevronRight size={17} />
        </button>
      </div>
      <div
        className="date-picker-grid"
        role="grid"
        aria-label={`Календарь: ${label}`}
      >
        <div className="date-picker-week" role="row">
          {weekdays.map((day) => (
            <span key={day} role="columnheader">
              {day}
            </span>
          ))}
        </div>
        {Array.from({ length: 6 }, (_, row) => (
          <div className="date-picker-week" role="row" key={row}>
            {days.slice(row * 7, row * 7 + 7).map((day) => (
              <span role="gridcell" key={day} aria-selected={day === value}>
                <button
                  type="button"
                  disabled={day.length !== 10 || day.startsWith('0000')}
                  data-date={day}
                  tabIndex={day === focused ? 0 : -1}
                  aria-label={readable(day)}
                  aria-current={day === today ? 'date' : undefined}
                  className={[
                    day.slice(0, 7) !== month.slice(0, 7)
                      ? 'outside-month'
                      : '',
                    day === value ? 'selected' : '',
                    day === today ? 'today' : '',
                  ].join(' ')}
                  onClick={() => choose(day)}
                  onKeyDown={(event) => {
                    let next: string | undefined;
                    const weekday = (parse(day)!.getUTCDay() + 6) % 7;
                    if (event.key === 'ArrowLeft') next = addDays(day, -1);
                    if (event.key === 'ArrowRight') next = addDays(day, 1);
                    if (event.key === 'ArrowUp') next = addDays(day, -7);
                    if (event.key === 'ArrowDown') next = addDays(day, 7);
                    if (event.key === 'Home') next = addDays(day, -weekday);
                    if (event.key === 'End') next = addDays(day, 6 - weekday);
                    if (event.key === 'PageUp') next = changeMonth(day, -1);
                    if (event.key === 'PageDown') next = changeMonth(day, 1);
                    if (!next) return;
                    event.preventDefault();
                    if (next.length !== 10 || next.startsWith('0000')) return;
                    focusRequested.current = true;
                    setFocused(next);
                    setMonth(firstOfMonth(next));
                  }}
                >
                  {Number(day.slice(-2))}
                </button>
              </span>
            ))}
          </div>
        ))}
      </div>
      <div className="date-picker-manual">
        <label>
          <span>Ввести дату</span>
          <input
            type="text"
            inputMode="numeric"
            aria-label={`${label}: ввести дату`}
            placeholder="ДД.ММ.ГГГГ"
            value={input}
            maxLength={10}
            aria-invalid={!!error}
            onChange={(event) => {
              setInput(event.target.value);
              setError('');
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                saveInput();
              }
            }}
          />
        </label>
        <button type="button" className="date-picker-save" onClick={saveInput}>
          Сохранить
        </button>
      </div>
      {error && (
        <p className="date-picker-error" role="alert">
          {error}
        </p>
      )}
      <button
        type="button"
        className="date-picker-clear"
        onClick={() => choose('')}
      >
        Убрать дату
      </button>
    </div>
  );
}
