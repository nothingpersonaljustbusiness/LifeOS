import { dateKey, now, uid, type State } from './model';
export type Role = 'Владелец' | 'Замдиректор' | 'Сотрудник';
export interface Employee {
  id: string;
  name: string;
  position: string;
  role: Role;
  salaryCents: number;
}
export interface Kpi {
  id: string;
  title: string;
  rateCents: number;
}
export interface Goal {
  id: string;
  employeeId: string;
  kpiId: string;
  month: string;
  quantity: number;
}
export interface Contribution {
  employeeId: string;
  minutes: number;
}
export interface ResultLine {
  kpiId: string;
  title: string;
  quantity: number;
  rateCents: number;
}
export interface Allocation {
  employeeId: string;
  cents: number;
}
export interface Result {
  id: string;
  title: string;
  partner: string;
  url: string;
  image?: string;
  agreement: string;
  publishedOn: string;
  taskId?: string;
  articleIds: string[];
  lines: ResultLine[];
  contributions: Contribution[];
  status: 'На проверке' | 'Подтвержден' | 'На доработку' | 'Отклонен';
  submittedAt: string;
  acceptedAt?: string;
  reviewedBy?: string;
  comment?: string;
  allocations?: Allocation[];
}
export interface Payroll {
  id: string;
  employeeId: string;
  employeeName: string;
  month: string;
  salaryCents: number;
  bonusCents: number;
  resultIds: string[];
  approvedAt: string;
  approvedBy: string;
  paidAt?: string;
}
export interface Article {
  id: string;
  title: string;
  url: string;
  text: string;
  image?: string;
}
export interface Post {
  id: string;
  title: string;
  text: string;
  url: string;
  platform: string;
  date: string;
  image?: string;
  articleIds: string[];
  taskId?: string;
  status: 'Запланирован' | 'Опубликован';
  telegramKey?: string;
  telegramFileId?: string;
}
export interface Audit {
  id: string;
  at: string;
  text: string;
  actor: string;
}
export interface Business {
  employees: Employee[];
  kpis: Kpi[];
  goals: Goal[];
  results: Result[];
  payrolls: Payroll[];
  articles: Article[];
  posts: Post[];
  audit: Audit[];
}
export const monthKey = (value = now()) => dateKey(new Date(value)).slice(0, 7);
export const money = (cents: number) =>
  new Intl.NumberFormat('ru-RU', {
    style: 'currency',
    currency: 'RUB',
    maximumFractionDigits: 2,
  }).format(cents / 100);
export function cents(value: FormDataEntryValue | null): number {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0 || n > 1e9)
    throw new Error('Укажите корректную сумму.');
  return Math.round(n * 100);
}
export function seedBusiness(): Business {
  return {
    employees: [
      {
        id: 'me',
        name: 'Я',
        position: 'Руководитель',
        role: 'Владелец',
        salaryCents: 0,
      },
      {
        id: 'deputy',
        name: 'Замдиректор',
        position: 'Управление',
        role: 'Замдиректор',
        salaryCents: 0,
      },
      {
        id: 'smm1',
        name: 'SMM · 1',
        position: 'Социальные сети',
        role: 'Сотрудник',
        salaryCents: 0,
      },
      {
        id: 'smm2',
        name: 'SMM · 2',
        position: 'Социальные сети',
        role: 'Сотрудник',
        salaryCents: 0,
      },
      {
        id: 'pr',
        name: 'PR',
        position: 'Медиа и партнерства',
        role: 'Сотрудник',
        salaryCents: 0,
      },
      {
        id: 'assistant',
        name: 'Помощник',
        position: 'Рассылки',
        role: 'Сотрудник',
        salaryCents: 0,
      },
    ],
    kpis: [],
    goals: [],
    results: [],
    payrolls: [],
    articles: [],
    posts: [],
    audit: [],
  };
}
export function withAudit(state: State, text: string): State {
  return {
    ...state,
    audit: [...state.audit, { id: uid(), at: now(), text, actor: 'me' }],
  };
}
export const totalBonus = (result: Result) =>
  result.lines.reduce((n, l) => n + l.quantity * l.rateCents, 0);
// Largest-remainder allocation preserves every kopeck. Ties follow participant order.
export function splitBonus(
  total: number,
  people: Contribution[],
): Allocation[] {
  if (
    !Number.isSafeInteger(total) ||
    total < 0 ||
    !people.length ||
    new Set(people.map((p) => p.employeeId)).size !== people.length ||
    people.some((p) => !Number.isSafeInteger(p.minutes) || p.minutes <= 0)
  )
    throw new Error(
      'Укажите положительное время каждого участника без повторов.',
    );
  const minutes = people.reduce((n, p) => n + p.minutes, 0);
  if (!Number.isSafeInteger(minutes)) throw new Error('Слишком большое время.');
  const values = people.map((p, index) => {
    const product = BigInt(total) * BigInt(p.minutes);
    return {
      employeeId: p.employeeId,
      cents: Number(product / BigInt(minutes)),
      remainder: product % BigInt(minutes),
      index,
    };
  });
  const ranked = [...values].sort((a, b) =>
    a.remainder === b.remainder
      ? a.index - b.index
      : a.remainder > b.remainder
        ? -1
        : 1,
  );
  let remaining = total - values.reduce((n, p) => n + p.cents, 0);
  for (const p of ranked) {
    if (!remaining) break;
    p.cents++;
    remaining--;
  }
  return values.map(({ employeeId, cents }) => ({ employeeId, cents }));
}
export function approveResult(state: State, id: string, at = now()): State {
  const r = state.results.find((x) => x.id === id);
  if (!r || r.status !== 'На проверке')
    throw new Error('Результат уже обработан.');
  if (
    !r.lines.length ||
    r.lines.some(
      (l) =>
        !Number.isSafeInteger(l.quantity) ||
        l.quantity < 1 ||
        !Number.isSafeInteger(l.rateCents) ||
        l.rateCents < 0,
    )
  )
    throw new Error('Проверьте KPI и количество.');
  if (!r.url && !r.image) throw new Error('Добавьте ссылку или скриншот.');
  if (
    r.contributions.some(
      (c) => !state.employees.some((e) => e.id === c.employeeId),
    )
  )
    throw new Error('Участник не найден.');
  const month = monthKey(at);
  if (
    state.payrolls.some(
      (p) =>
        p.month === month &&
        r.contributions.some((c) => c.employeeId === p.employeeId),
    )
  )
    throw new Error(
      'Расчет участника за этот месяц уже утвержден. Приемка заблокирована: нельзя менять закрытый расчет.',
    );
  const allocations = splitBonus(totalBonus(r), r.contributions);
  return withAudit(
    {
      ...state,
      results: state.results.map((x) =>
        x.id === id
          ? {
              ...x,
              status: 'Подтвержден',
              acceptedAt: at,
              reviewedBy: 'me',
              allocations,
            }
          : x,
      ),
    },
    `Принят результат «${r.title}»: ${money(totalBonus(r))}`,
  );
}
export function employeeBonus(
  state: State,
  employeeId: string,
  month: string,
): number {
  return state.results
    .filter(
      (r) => r.status === 'Подтвержден' && monthKey(r.acceptedAt!) === month,
    )
    .reduce(
      (n, r) =>
        n +
        (r.allocations?.find((a) => a.employeeId === employeeId)?.cents || 0),
      0,
    );
}
export function goalActual(state: State, goal: Goal): number {
  return state.results
    .filter(
      (r) =>
        r.status === 'Подтвержден' &&
        monthKey(r.acceptedAt!) === goal.month &&
        r.contributions.some((c) => c.employeeId === goal.employeeId),
    )
    .reduce((n, r) => {
      const all = r.contributions.reduce((sum, c) => sum + c.minutes, 0);
      const share =
        (r.contributions.find((c) => c.employeeId === goal.employeeId)
          ?.minutes || 0) / all;
      return (
        n +
        r.lines
          .filter((l) => l.kpiId === goal.kpiId)
          .reduce((sum, l) => sum + l.quantity * share, 0)
      );
    }, 0);
}
export function approvePayroll(
  state: State,
  employeeId: string,
  month: string,
  at = now(),
): State {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month) || month >= monthKey(at))
    throw new Error('Расчет доступен только после окончания месяца.');
  if (
    state.payrolls.some((p) => p.month === month && p.employeeId === employeeId)
  )
    throw new Error('Месяц уже утвержден.');
  const employee = state.employees.find((e) => e.id === employeeId);
  if (!employee) throw new Error('Сотрудник не найден.');
  const resultIds = state.results
    .filter(
      (r) =>
        r.status === 'Подтвержден' &&
        monthKey(r.acceptedAt!) === month &&
        r.allocations?.some((a) => a.employeeId === employeeId),
    )
    .map((r) => r.id);
  return withAudit(
    {
      ...state,
      payrolls: [
        ...state.payrolls,
        {
          id: uid(),
          employeeId,
          employeeName: employee.name,
          month,
          salaryCents: employee.salaryCents,
          bonusCents: employeeBonus(state, employeeId, month),
          resultIds,
          approvedAt: at,
          approvedBy: 'me',
        },
      ],
    },
    `Утвержден расчет ${employee.name} за ${month}`,
  );
}
export function payPayroll(state: State, id: string, paidAt: string): State {
  const p = state.payrolls.find((p) => p.id === id);
  if (!p || p.paidAt) throw new Error('Выплата уже отмечена или не найдена.');
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(paidAt) ||
    paidAt < dateKey(new Date(p.approvedAt)) ||
    paidAt > dateKey()
  )
    throw new Error(
      'Дата оплаты должна быть между утверждением и сегодняшним днем.',
    );
  return withAudit(
    {
      ...state,
      payrolls: state.payrolls.map((p) => (p.id === id ? { ...p, paidAt } : p)),
    },
    `Оплачен месяц ${p.month}: ${p.employeeName}`,
  );
}
export function businessDaysSince(iso: string, today = dateKey()): number {
  let d = new Date(dateKey(new Date(iso)) + 'T12:00:00Z');
  const end = new Date(today + 'T12:00:00Z');
  let count = 0;
  while (d < end) {
    d = new Date(d.getTime() + 86400000);
    if (d.getUTCDay() !== 0 && d.getUTCDay() !== 6) count++;
  }
  return count;
}
export function safeUrl(value: string, required = false): string {
  const raw = value.trim();
  if (!raw && !required) return '';
  try {
    const u = new URL(raw);
    if (!['https:', 'http:'].includes(u.protocol)) throw new Error();
    return u.href;
  } catch {
    throw new Error('Укажите полную HTTP/HTTPS-ссылку.');
  }
}
export async function readImage(
  file: File | undefined,
): Promise<string | undefined> {
  if (!file?.size) return undefined;
  if (
    !['image/png', 'image/jpeg', 'image/webp'].includes(file.type) ||
    file.size > 1024 * 1024
  )
    throw new Error('Картинка: PNG, JPG или WebP до 1 МБ.');
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Не удалось прочитать файл.'));
    reader.readAsDataURL(file);
  });
}
