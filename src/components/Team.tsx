import { useState } from 'react';
import { Plus, Users, Check, ArrowUpRight } from 'lucide-react';
import type { State } from '../lib/model';
import { uid, now, dateKey, dateLabel } from '../lib/model';
import {
  approvePayroll,
  approveResult,
  businessDaysSince,
  cents,
  employeeBonus,
  goalActual,
  money,
  monthKey,
  payPayroll,
  readImage,
  safeUrl,
  splitBonus,
  totalBonus,
  withAudit,
  type Employee,
  type Result,
} from '../lib/business';
import type { Update } from './TaskDetail';
import Modal from './Modal';

export default function Team({
  state,
  update,
  openTask,
}: {
  state: State;
  update: Update;
  openTask: (id: string) => void;
}) {
  const [tab, setTab] = useState<'people' | 'results' | 'rates' | 'payroll'>(
    'people',
  );
  const [employeeId, setEmployeeId] = useState('smm1');
  const [month, setMonth] = useState(monthKey());
  const [modal, setModal] = useState<'employee' | 'result' | 'goal' | null>(
    null,
  );
  const [editing, setEditing] = useState<Employee | null>(null);
  const [error, setError] = useState('');
  const [payment, setPayment] = useState<string | null>(null);
  const [review, setReview] = useState<{
    id: string;
    status: 'На доработку' | 'Отклонен';
  } | null>(null);
  const employee =
    state.employees.find((e) => e.id === employeeId) || state.employees[0];
  function action(fn: (s: State) => State) {
    try {
      update(fn);
      setError('');
    } catch (e) {
      setError(
        e instanceof Error ? e.message : 'Не удалось выполнить действие.',
      );
    }
  }
  const goals = state.goals.filter(
    (g) => g.employeeId === employee.id && g.month === month,
  );
  const forecast = goals.reduce(
    (n, g) =>
      n +
      g.quantity * (state.kpis.find((k) => k.id === g.kpiId)?.rateCents || 0),
    0,
  );
  const bonus = employeeBonus(state, employee.id, month);
  const pending = state.results
    .filter(
      (r) =>
        r.status === 'На проверке' &&
        r.contributions.some((c) => c.employeeId === employee.id),
    )
    .reduce(
      (n, r) =>
        n +
        (splitBonus(totalBonus(r), r.contributions).find(
          (a) => a.employeeId === employee.id,
        )?.cents || 0),
      0,
    );
  const personalTasks = state.tasks.filter(
    (t) =>
      t.ownerId === employee.id ||
      t.collaboratorIds?.includes(employee.id) ||
      (employee.id === 'me' && t.owner === 'Я'),
  );
  const histories = state.payrolls
    .filter((p) => p.employeeId === employee.id)
    .sort((a, b) => b.month.localeCompare(a.month));
  return (
    <>
      <div className="module-header">
        <div>
          <span className="eyebrow">ЛЮДИ И РЕЗУЛЬТАТЫ</span>
          <h2>Команда</h2>
        </div>
        <div className="segmented module-tabs">
          {(
            [
              ['people', 'Сотрудники'],
              ['results', 'Приемка'],
              ['rates', 'Каталог KPI'],
              ['payroll', 'Выплаты'],
            ] as const
          ).map(([id, title]) => (
            <button
              key={id}
              aria-pressed={tab === id}
              onClick={() => setTab(id)}
            >
              {title}
            </button>
          ))}
        </div>
      </div>
      <p className="notice">
        Локальная версия владельца. Все данные доступны в этом браузере; вход
        сотрудников и серверное разграничение доступа еще не подключены.
      </p>
      {error && (
        <p className="notice" role="alert">
          {error}
        </p>
      )}
      {(tab === 'people' || tab === 'payroll') && (
        <div className="toolbar">
          <select
            aria-label="Сотрудник"
            value={employee.id}
            onChange={(e) => setEmployeeId(e.target.value)}
          >
            {state.employees.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}
          </select>
          <label className="month-label">
            Месяц
            <input
              type="month"
              aria-label="Расчетный месяц"
              value={month}
              onChange={(e) => {
                if (e.target.value) setMonth(e.target.value);
              }}
            />
          </label>
          <button
            className="secondary"
            onClick={() => {
              setEditing(null);
              setModal('employee');
            }}
          >
            <Plus size={16} />
            Добавить сотрудника
          </button>
        </div>
      )}
      {tab === 'people' && (
        <>
          <section className="employee-hero panel">
            <span className="employee-avatar">
              <Users size={30} />
            </span>
            <div>
              <h2>{employee.name}</h2>
              <p>
                {employee.position} · {employee.role}
              </p>
            </div>
            <button
              className="text-button"
              onClick={() => {
                setEditing(employee);
                setModal('employee');
              }}
            >
              Изменить карточку
            </button>
          </section>
          <div className="metrics business-metrics">
            {[
              ['Оклад', money(employee.salaryCents)],
              ['Подтверждено за месяц', money(bonus)],
              ['При выполнении плана', money(forecast)],
              ['На проверке · все месяцы', money(pending)],
            ].map(([label, value]) => (
              <div className="metric" key={label}>
                <span className="metric-label">{label}</span>
                <strong>{value}</strong>
              </div>
            ))}
          </div>
          <p className="footnote">
            «При выполнении плана» — бонус без оклада по текущим ставкам. На
            проверке — ожидаемая сумма, она еще не начислена. Прогноз по темпу
            появится после накопления данных.
          </p>
          <div className="dashboard-bottom">
            <section className="panel">
              <div className="section-heading">
                <h2>Цели на {month}</h2>
                <button
                  className="text-button"
                  onClick={() => setModal('goal')}
                >
                  <Plus size={15} />
                  Цель
                </button>
              </div>
              {goals.map((g) => {
                const actual = goalActual(state, g);
                const pct = Math.round((actual / g.quantity) * 100);
                return (
                  <div className="goal-row" key={g.id}>
                    <div>
                      <b>{state.kpis.find((k) => k.id === g.kpiId)?.title}</b>
                      <span>
                        {Number(actual.toFixed(2))} / {g.quantity} · {pct}%
                      </span>
                    </div>
                    <div className="progress">
                      <span style={{ width: Math.min(pct, 100) + '%' }} />
                    </div>
                    {pct > 100 && (
                      <small>
                        Перевыполнение:{' '}
                        {Number((actual - g.quantity).toFixed(2))}
                      </small>
                    )}
                  </div>
                );
              })}
              {!goals.length && (
                <p className="muted">Добавь месячные цели сотрудника.</p>
              )}
              <p className="footnote">
                Совместный результат засчитывается в доле подтвержденных часов,
                чтобы не удваивать общий факт.
              </p>
            </section>
            <section className="panel">
              <h2>Задачи сотрудника</h2>
              {personalTasks.map((t) => (
                <button
                  className="radar-row"
                  key={t.id}
                  onClick={() => openTask(t.id)}
                >
                  <span>
                    <b>{t.title}</b>
                    <small>{t.stage}</small>
                  </span>
                  <ArrowUpRight size={16} />
                </button>
              ))}
              {!personalTasks.length && (
                <p className="footnote">
                  Назначь сотрудника ответственным или соисполнителем в карточке
                  задачи.
                </p>
              )}
            </section>
          </div>
          <section className="panel spaced">
            <h2>История оплат</h2>
            {histories.map((p) => (
              <div className="source-row" key={p.id}>
                <div>
                  <b>
                    {p.month} · {money(p.salaryCents + p.bonusCents)}
                  </b>
                  <small>
                    Оклад {money(p.salaryCents)} + бонус {money(p.bonusCents)}
                  </small>
                </div>
                <span>
                  {p.paidAt
                    ? `Оплачено ${dateLabel(p.paidAt)}`
                    : 'Утверждено, ожидает оплаты'}
                </span>
              </div>
            ))}
            {!histories.length && (
              <p className="footnote">
                После закрытия месяца здесь появятся расчеты и даты выплат.
              </p>
            )}
          </section>
        </>
      )}
      {tab === 'rates' && (
        <section className="panel">
          <h2>Общие ставки PR и SMM</h2>
          <p className="footnote">
            Цены задаешь ты. Ранее поданные результаты сохраняют свою ставку.
            Публикации в собственных каналах не считаются партнерским KPI.
          </p>
          <form
            className="source-form"
            onSubmit={(e) => {
              e.preventDefault();
              const form = e.currentTarget;
              const d = new FormData(form);
              const title = String(d.get('title')).trim();
              if (!title) return;
              action((s) =>
                withAudit(
                  {
                    ...s,
                    kpis: [
                      ...s.kpis,
                      { id: uid(), title, rateCents: cents(d.get('rate')) },
                    ],
                  },
                  `Добавлен KPI «${title}»`,
                ),
              );
              form.reset();
            }}
          >
            <input
              name="title"
              aria-label="Название KPI"
              placeholder="Размещение у партнера"
              required
              maxLength={160}
            />
            <input
              name="rate"
              aria-label="Ставка KPI"
              type="number"
              min="0"
              max="1000000000"
              step="0.01"
              required
              placeholder="Ставка, ₽"
            />
            <button className="primary">Добавить KPI</button>
          </form>
          {state.kpis.map((k) => (
            <form
              className="rate-row"
              key={k.id}
              onSubmit={(e) => {
                e.preventDefault();
                const d = new FormData(e.currentTarget);
                action((s) =>
                  withAudit(
                    {
                      ...s,
                      kpis: s.kpis.map((x) =>
                        x.id === k.id
                          ? { ...x, rateCents: cents(d.get('rate')) }
                          : x,
                      ),
                    },
                    `Изменена ставка «${k.title}»`,
                  ),
                );
              }}
            >
              <span>{k.title}</span>
              <input
                aria-label={`Ставка ${k.title}`}
                name="rate"
                type="number"
                min="0"
                max="1000000000"
                step="0.01"
                defaultValue={k.rateCents / 100}
              />
              <button className="secondary">Сохранить</button>
            </form>
          ))}
        </section>
      )}
      {tab === 'results' && (
        <>
          <div className="section-heading">
            <h2>Результаты и приемка</h2>
            <button
              className="primary"
              disabled={!state.kpis.length}
              onClick={() => setModal('result')}
            >
              <Plus size={16} />
              Подать результат
            </button>
          </div>
          {!state.kpis.length && (
            <p className="notice">
              Сначала добавь виды KPI и ставки в каталоге.
            </p>
          )}
          <p className="footnote">
            Проверка за 5–7 рабочих дней с отправки. Счетчик пока учитывает
            понедельник–пятницу, без праздничных переносов.
          </p>
          <div className="results-grid">
            {[...state.results].reverse().map((r) => (
              <article className="panel result-card" key={r.id}>
                <div className="section-heading">
                  <span className="pill">{r.status}</span>
                  <span>{money(totalBonus(r))}</span>
                </div>
                {r.image && (
                  <img
                    className="evidence-image"
                    src={r.image}
                    alt="Скриншот размещения"
                  />
                )}
                <h3>{r.title}</h3>
                <p className="muted">
                  {r.partner} · {dateLabel(r.publishedOn)}
                </p>
                <p className="footnote">
                  Договоренность: {r.agreement || 'Без ограничения срока'}
                </p>
                {r.url && (
                  <a href={r.url} target="_blank" rel="noopener noreferrer">
                    Открыть публикацию ↗
                  </a>
                )}
                <ul className="result-lines">
                  {r.lines.map((l) => (
                    <li key={l.kpiId}>
                      {l.title}: {l.quantity} × {money(l.rateCents)}
                    </li>
                  ))}
                </ul>
                {r.contributions.map((c) => (
                  <p className="footnote" key={c.employeeId}>
                    {state.employees.find((e) => e.id === c.employeeId)?.name}:{' '}
                    {c.minutes / 60} ч ·{' '}
                    {money(
                      (
                        r.allocations ||
                        splitBonus(totalBonus(r), r.contributions)
                      ).find((a) => a.employeeId === c.employeeId)?.cents || 0,
                    )}
                  </p>
                ))}
                {r.taskId && (
                  <button
                    className="text-button"
                    onClick={() => openTask(r.taskId!)}
                  >
                    Связанная задача ↗
                  </button>
                )}
                {r.comment && <p className="notice">{r.comment}</p>}
                {r.status === 'На проверке' && (
                  <>
                    <p
                      className={
                        businessDaysSince(r.submittedAt) > 7
                          ? 'error'
                          : 'footnote'
                      }
                    >
                      На проверке: {businessDaysSince(r.submittedAt)} раб. дн.
                      {businessDaysSince(r.submittedAt) >= 5
                        ? ' · Требует внимания'
                        : ''}
                    </p>
                    <div className="button-row">
                      <button
                        className="primary"
                        onClick={() => action((s) => approveResult(s, r.id))}
                      >
                        <Check size={15} />
                        Принять
                      </button>
                      <button
                        className="secondary"
                        onClick={() =>
                          setReview({ id: r.id, status: 'На доработку' })
                        }
                      >
                        Вернуть
                      </button>
                      <button
                        className="text-button"
                        onClick={() =>
                          setReview({ id: r.id, status: 'Отклонен' })
                        }
                      >
                        Отклонить
                      </button>
                    </div>
                  </>
                )}
                {r.status === 'На доработку' && (
                  <form
                    className="spaced"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const d = new FormData(e.currentTarget);
                      try {
                        const url = safeUrl(String(d.get('url')));
                        const image =
                          (await readImage(d.get('image') as File)) || r.image;
                        if (!url && !image)
                          throw new Error('Нужны ссылка или скриншот.');
                        action((s) =>
                          withAudit(
                            {
                              ...s,
                              results: s.results.map((x) =>
                                x.id === r.id
                                  ? {
                                      ...x,
                                      url,
                                      image,
                                      agreement: String(d.get('agreement')),
                                      status: 'На проверке',
                                      submittedAt: now(),
                                    }
                                  : x,
                              ),
                            },
                            `Повторно подан результат «${r.title}»`,
                          ),
                        );
                      } catch (e) {
                        setError((e as Error).message);
                      }
                    }}
                  >
                    <label>
                      Ссылка
                      <input name="url" type="url" defaultValue={r.url} />
                    </label>
                    <label>
                      Условия размещения
                      <input name="agreement" defaultValue={r.agreement} />
                    </label>
                    <label>
                      Новый скриншот
                      <input
                        name="image"
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                      />
                    </label>
                    <button className="secondary spaced">
                      Отправить повторно
                    </button>
                  </form>
                )}
              </article>
            ))}
          </div>
        </>
      )}
      {tab === 'payroll' && (
        <section className="panel">
          <h2>
            Расчет за {month} · {employee.name}
          </h2>
          <p className="footnote">
            Месяц определяется датой приемки. Утверждение — после окончания
            месяца. Оплата — отдельная отметка о фактическом переводе денег.
          </p>
          {(() => {
            const p = state.payrolls.find(
              (p) => p.employeeId === employee.id && p.month === month,
            );
            return (
              <>
                <div className="payroll-total">
                  <span>
                    Оклад <b>{money(p?.salaryCents ?? employee.salaryCents)}</b>
                  </span>
                  <span>
                    Бонус <b>{money(p?.bonusCents ?? bonus)}</b>
                  </span>
                  <span>
                    Итого{' '}
                    <b>
                      {money(
                        (p?.salaryCents ?? employee.salaryCents) +
                          (p?.bonusCents ?? bonus),
                      )}
                    </b>
                  </span>
                </div>
                {!p ? (
                  <button
                    className="primary"
                    onClick={() =>
                      action((s) => approvePayroll(s, employee.id, month))
                    }
                  >
                    Утвердить расчет месяца
                  </button>
                ) : p.paidAt ? (
                  <p className="paid-status">
                    Месяц оплачен · {dateLabel(p.paidAt)}
                  </p>
                ) : (
                  <button className="primary" onClick={() => setPayment(p.id)}>
                    Отметить полную оплату
                  </button>
                )}
              </>
            );
          })()}
          <p className="footnote">
            Утвержденный расчет фиксирует оклад, бонус и список результатов.
            Изменение ставок не пересчитывает его. Ожидающие приемки результаты
            войдут в месяц фактического подтверждения.
          </p>
        </section>
      )}
      {modal === 'employee' && (
        <Modal
          title={editing ? 'Карточка сотрудника' : 'Новый сотрудник'}
          close={() => setModal(null)}
        >
          <form
            className="editor-form"
            onSubmit={(e) => {
              e.preventDefault();
              const d = new FormData(e.currentTarget);
              try {
                const name = String(d.get('name')).trim();
                if (!name) return;
                const person: Employee = {
                  id: editing?.id || uid(),
                  name,
                  position: String(d.get('position')),
                  role: d.get('role') as Employee['role'],
                  salaryCents: cents(d.get('salary')),
                };
                update((s) =>
                  withAudit(
                    {
                      ...s,
                      employees: editing
                        ? s.employees.map((x) =>
                            x.id === person.id ? person : x,
                          )
                        : [...s.employees, person],
                    },
                    `Сохранена карточка «${person.name}»`,
                  ),
                );
                setEmployeeId(person.id);
                setModal(null);
              } catch (e) {
                setError((e as Error).message);
              }
            }}
          >
            <label>
              Имя
              <input
                name="name"
                defaultValue={editing?.name}
                required
                maxLength={100}
              />
            </label>
            <label>
              Должность
              <input
                name="position"
                defaultValue={editing?.position}
                required
              />
            </label>
            <label>
              Роль
              <select name="role" defaultValue={editing?.role || 'Сотрудник'}>
                <option>Сотрудник</option>
                <option>Замдиректор</option>
                <option>Владелец</option>
              </select>
            </label>
            <label>
              Оклад, ₽
              <input
                name="salary"
                type="number"
                min="0"
                max="1000000000"
                step="0.01"
                defaultValue={(editing?.salaryCents || 0) / 100}
                required
              />
            </label>
            <p className="footnote">
              Роль пока записывается в карточку. Это не создание учетной записи
              и не выдача серверных прав.
            </p>
            <button className="primary">Сохранить сотрудника</button>
          </form>
        </Modal>
      )}
      {modal === 'goal' && (
        <Modal title="Месячная цель" close={() => setModal(null)}>
          <form
            className="editor-form"
            onSubmit={(e) => {
              e.preventDefault();
              const d = new FormData(e.currentTarget);
              const kpiId = String(d.get('kpi'));
              const quantity = Number(d.get('quantity'));
              if (!kpiId) return;
              action((s) => ({
                ...s,
                goals: [
                  ...s.goals.filter(
                    (g) =>
                      !(
                        g.employeeId === employee.id &&
                        g.month === month &&
                        g.kpiId === kpiId
                      ),
                  ),
                  {
                    id: uid(),
                    employeeId: employee.id,
                    month,
                    kpiId,
                    quantity,
                  },
                ],
              }));
              setModal(null);
            }}
          >
            <p>
              {employee.name} · {month}
            </p>
            <label>
              KPI
              <select name="kpi" required>
                {state.kpis.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.title}
                  </option>
                ))}
              </select>
            </label>
            <label>
              План, результатов
              <input
                name="quantity"
                type="number"
                min="1"
                max="100000"
                step="1"
                defaultValue="10"
                required
              />
            </label>
            <button className="primary" disabled={!state.kpis.length}>
              Сохранить цель
            </button>
          </form>
        </Modal>
      )}
      {modal === 'result' && (
        <ResultForm
          state={state}
          close={() => setModal(null)}
          save={(r) => {
            update((s) =>
              withAudit(
                { ...s, results: [...s.results, r] },
                `Подан результат «${r.title}»`,
              ),
            );
            setModal(null);
          }}
        />
      )}
      {review && (
        <Modal title="Решение по результату" close={() => setReview(null)}>
          <form
            className="editor-form"
            onSubmit={(e) => {
              e.preventDefault();
              const comment = String(
                new FormData(e.currentTarget).get('comment'),
              ).trim();
              if (!comment) return;
              action((s) =>
                withAudit(
                  {
                    ...s,
                    results: s.results.map((r) =>
                      r.id === review.id && r.status === 'На проверке'
                        ? { ...r, status: review.status, comment }
                        : r,
                    ),
                  },
                  `${review.status}: ${comment}`,
                ),
              );
              setReview(null);
            }}
          >
            <label>
              Комментарий
              <textarea name="comment" required />
            </label>
            <button className="primary">
              {review.status === 'Отклонен'
                ? 'Отклонить результат'
                : 'Вернуть на доработку'}
            </button>
          </form>
        </Modal>
      )}
      {payment && (
        <Modal title="Подтверждение оплаты" close={() => setPayment(null)}>
          <form
            className="editor-form"
            onSubmit={(e) => {
              e.preventDefault();
              const date = String(new FormData(e.currentTarget).get('date'));
              try {
                update((s) => payPayroll(s, payment, date));
                setPayment(null);
              } catch (e) {
                setError((e as Error).message);
                setPayment(null);
              }
            }}
          >
            <p>
              Отметка фиксирует уже выполненную полную выплату. Приложение не
              переводит деньги.
            </p>
            <label>
              Дата оплаты
              <input
                name="date"
                type="date"
                defaultValue={dateKey()}
                max={dateKey()}
                required
              />
            </label>
            <button className="primary">Подтверждаю полную оплату</button>
          </form>
        </Modal>
      )}
    </>
  );
}
function ResultForm({
  state,
  save,
  close,
}: {
  state: State;
  save: (r: Result) => void;
  close: () => void;
}) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <Modal title="Новый результат KPI" close={close}>
      <form
        className="editor-form"
        onSubmit={async (e) => {
          e.preventDefault();
          const d = new FormData(e.currentTarget);
          setBusy(true);
          try {
            const title = String(d.get('title')).trim();
            if (!title) throw new Error('Укажите название.');
            const url = safeUrl(String(d.get('url')));
            const image = await readImage(d.get('image') as File);
            if (!url && !image)
              throw new Error('Добавьте ссылку или скриншот.');
            if (
              url &&
              state.results.some(
                (r) => r.url === url && r.status !== 'Отклонен',
              )
            )
              throw new Error(
                'Эта ссылка уже подана. Добавьте все KPI в один результат.',
              );
            const lines = state.kpis.flatMap((k) => {
              const quantity = Number(d.get('kpi:' + k.id));
              return quantity > 0
                ? [
                    {
                      kpiId: k.id,
                      title: k.title,
                      rateCents: k.rateCents,
                      quantity,
                    },
                  ]
                : [];
            });
            if (!lines.length)
              throw new Error('Укажите количество хотя бы для одного KPI.');
            const contributions = state.employees.flatMap((e) => {
              const hours = Number(d.get('hours:' + e.id));
              return hours > 0
                ? [{ employeeId: e.id, minutes: Math.round(hours * 60) }]
                : [];
            });
            splitBonus(
              lines.reduce((n, l) => n + l.rateCents * l.quantity, 0),
              contributions,
            );
            save({
              id: uid(),
              title,
              partner: String(d.get('partner')).trim(),
              url,
              image,
              agreement: String(d.get('agreement')),
              publishedOn: String(d.get('date')),
              taskId: String(d.get('taskId')) || undefined,
              articleIds: d.getAll('articles').map(String),
              lines,
              contributions,
              status: 'На проверке',
              submittedAt: now(),
            });
          } catch (e) {
            setError((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        {error && (
          <p className="notice" role="alert">
            {error}
          </p>
        )}
        <label>
          Название результата
          <input name="title" required maxLength={200} />
        </label>
        <div className="form-grid">
          <label>
            Партнер / площадка
            <input name="partner" required maxLength={150} />
          </label>
          <label>
            Дата публикации
            <input
              name="date"
              type="date"
              required
              defaultValue={dateKey()}
              max={dateKey()}
            />
          </label>
        </div>
        <label>
          Ссылка на размещение
          <input name="url" type="url" placeholder="https://…" />
        </label>
        <label>
          Скриншот, до 1 МБ
          <input
            name="image"
            type="file"
            accept="image/png,image/jpeg,image/webp"
          />
        </label>
        <label>
          Договоренность о сроке
          <input
            name="agreement"
            placeholder="Например: размещение на 1 день"
          />
        </label>
        <h3>Какие KPI закрывает результат</h3>
        {state.kpis.map((k) => (
          <label key={k.id}>
            {k.title} · {money(k.rateCents)} за единицу
            <input
              name={'kpi:' + k.id}
              type="number"
              min="0"
              max="100000"
              step="1"
              defaultValue="0"
            />
          </label>
        ))}
        <h3>Участники и часы</h3>
        <p className="footnote">
          Бонус делится пропорционально времени. При приемке ты подтверждаешь
          указанные часы.
        </p>
        <div className="form-grid">
          {state.employees.map((e) => (
            <label key={e.id}>
              {e.name}, ч
              <input
                name={'hours:' + e.id}
                type="number"
                min="0"
                max="10000"
                step="0.25"
                defaultValue="0"
              />
            </label>
          ))}
        </div>
        <label>
          Связанная задача
          <select name="taskId">
            <option value="">Не связана</option>
            {state.tasks.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title}
              </option>
            ))}
          </select>
        </label>
        {state.articles.length > 0 && (
          <fieldset>
            <legend>Упомянутые статьи</legend>
            {state.articles.map((a) => (
              <label className="check-label" key={a.id}>
                <input type="checkbox" name="articles" value={a.id} />
                {a.title}
              </label>
            ))}
          </fieldset>
        )}
        <button className="primary" disabled={busy}>
          {busy ? 'Сохранение…' : 'Отправить на приемку'}
        </button>
      </form>
    </Modal>
  );
}
