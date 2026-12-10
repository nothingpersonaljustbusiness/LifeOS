import type { ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
export interface CalendarItem {
  id: string;
  date: string;
  title: string;
  subtitle?: string;
  image?: string;
}
export function moveMonth(month: string, offset: number) {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + offset, 1));
  return d.toISOString().slice(0, 7);
}
export default function MonthCalendar({
  month,
  setMonth,
  items,
  open,
  thumbnail,
}: {
  month: string;
  setMonth: (m: string) => void;
  items: CalendarItem[];
  open: (id: string) => void;
  thumbnail?: (id: string) => ReactNode;
}) {
  const [year, m] = month.split('-').map(Number);
  const first = new Date(Date.UTC(year, m - 1, 1));
  const offset = (first.getUTCDay() + 6) % 7;
  const count = new Date(Date.UTC(year, m, 0)).getUTCDate();
  return (
    <section className="calendar-panel panel">
      <div className="section-heading">
        <button
          className="icon-button"
          aria-label="Предыдущий месяц"
          onClick={() => setMonth(moveMonth(month, -1))}
        >
          <ChevronLeft size={18} />
        </button>
        <h2>
          {first.toLocaleDateString('ru-RU', {
            month: 'long',
            year: 'numeric',
            timeZone: 'UTC',
          })}
        </h2>
        <button
          className="icon-button"
          aria-label="Следующий месяц"
          onClick={() => setMonth(moveMonth(month, 1))}
        >
          <ChevronRight size={18} />
        </button>
      </div>
      <div className="calendar-scroll">
        <div className="calendar-grid">
          {['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map((d) => (
            <div className="weekday" key={d}>
              {d}
            </div>
          ))}
          {Array.from(
            { length: Math.ceil((offset + count) / 7) * 7 },
            (_, i) => {
              const day = i - offset + 1;
              const date = month + '-' + String(day).padStart(2, '0');
              return (
                <div
                  className={
                    'calendar-day ' + (day < 1 || day > count ? 'outside' : '')
                  }
                  key={i}
                >
                  {day > 0 && day <= count && (
                    <>
                      <time>{day}</time>
                      {items
                        .filter((p) => p.date.slice(0, 10) === date)
                        .map((p) => (
                          <button
                            className="calendar-item"
                            key={p.id}
                            onClick={() => open(p.id)}
                          >
                            {p.image ? (
                              <img src={p.image} alt="" />
                            ) : (
                              thumbnail?.(p.id)
                            )}
                            <b>{p.title}</b>
                            {p.subtitle && <small>{p.subtitle}</small>}
                          </button>
                        ))}
                    </>
                  )}
                </div>
              );
            },
          )}
        </div>
      </div>
    </section>
  );
}
