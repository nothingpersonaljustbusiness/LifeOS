import type { State } from '../lib/model';
import { dateKey } from '../lib/model';
import { money, monthKey, totalBonus } from '../lib/business';
import { moveMonth } from './MonthCalendar';
export default function Analytics({ state }: { state: State }) {
  const month = monthKey();
  const months = Array.from({ length: 6 }, (_, i) => moveMonth(month, i - 5));
  const data = months.map((m) => ({
    month: m,
    created: state.tasks.filter((t) => monthKey(t.createdAt) === m).length,
    accepted: state.tasks.filter(
      (t) => t.closedAt && monthKey(t.closedAt) === m,
    ).length,
  }));
  const max = Math.max(1, ...data.flatMap((d) => [d.created, d.accepted]));
  const results = state.results.filter(
    (r) => r.status === 'Подтвержден' && monthKey(r.acceptedAt!) === month,
  );
  const published = state.results.filter(
    (r) => r.status === 'Подтвержден' && r.publishedOn.startsWith(month),
  );
  const completed = state.tasks.filter((t) => t.closedAt);
  const avg = completed.length
    ? Math.round(
        (completed.reduce(
          (n, t) =>
            n + (Date.parse(t.closedAt!) - Date.parse(t.createdAt)) / 86400000,
          0,
        ) /
          completed.length) *
          10,
      ) / 10
    : 0;
  return (
    <>
      <div className="dashboard-bottom">
        <section className="panel">
          <h2>Движение задач · 6 месяцев</h2>
          <p className="footnote">
            Созданы <i className="legend-dot blue-dot" /> Приняты{' '}
            <i className="legend-dot green-dot" />
          </p>
          <div
            className="bar-chart"
            role="img"
            aria-label="Созданные и принятые задачи за последние шесть месяцев"
          >
            {data.map((d) => (
              <div className="bar-group" key={d.month}>
                <div className="bars">
                  <div
                    style={{ height: Math.max(3, (d.created / max) * 110) }}
                    title={`Создано ${d.created}`}
                  >
                    <span>{d.created}</span>
                  </div>
                  <div
                    style={{ height: Math.max(3, (d.accepted / max) * 110) }}
                    title={`Принято ${d.accepted}`}
                  >
                    <span>{d.accepted}</span>
                  </div>
                </div>
                <small>{d.month.slice(5)}</small>
              </div>
            ))}
          </div>
          <p className="footnote">
            Средний срок от создания до последней приемки: {avg} дн.
            Возобновленные задачи не считаются принятыми.
          </p>
        </section>
        <section className="panel">
          <h2>Медиа и бонусы · {month}</h2>
          <div className="analytics-row">
            <span>Подтвержденные размещения по дате выхода</span>
            <b>{published.length}</b>
          </div>
          <div className="analytics-row">
            <span>Уникальные площадки</span>
            <b>
              {
                new Set(published.map((r) => r.partner.trim().toLowerCase()))
                  .size
              }
            </b>
          </div>
          <div className="analytics-row">
            <span>Начислено по дате приемки</span>
            <b>{money(results.reduce((n, r) => n + totalBonus(r), 0))}</b>
          </div>
          <div className="analytics-row">
            <span>Ожидают приемки · всего</span>
            <b>
              {state.results.filter((r) => r.status === 'На проверке').length}
            </b>
          </div>
          <p className="footnote">
            Ручной учет упоминаний. Это собственная статистика, не индекс
            сервиса «Медиалогия».
          </p>
        </section>
      </div>
      <section className="panel spaced">
        <h2>Нагрузка команды</h2>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Сотрудник</th>
                <th>Ответственный</th>
                <th>Соисполнитель</th>
                <th>На проверке</th>
                <th>Просрочено</th>
              </tr>
            </thead>
            <tbody>
              {state.employees.map((e) => {
                const own = state.tasks.filter(
                  (t) =>
                    t.ownerId === e.id || (e.id === 'me' && t.owner === 'Я'),
                );
                return (
                  <tr key={e.id}>
                    <td>{e.name}</td>
                    <td>{own.filter((t) => t.stage !== 'Готово').length}</td>
                    <td>
                      {
                        state.tasks.filter(
                          (t) =>
                            t.collaboratorIds?.includes(e.id) &&
                            t.stage !== 'Готово',
                        ).length
                      }
                    </td>
                    <td>
                      {own.filter((t) => t.stage === 'На проверке').length}
                    </td>
                    <td>
                      {
                        own.filter(
                          (t) =>
                            t.due &&
                            t.due < dateKey() &&
                            !['Готово', 'На проверке'].includes(t.stage),
                        ).length
                      }
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
