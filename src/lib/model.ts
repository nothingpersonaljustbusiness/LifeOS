import { seedBusiness, type Business } from './business';
export const stages = [
  'Входящие',
  'Запланировано',
  'В работе',
  'На проверке',
  'Готово',
] as const;
export type Stage = (typeof stages)[number];
export interface Project {
  id: string;
  title: string;
  description: string;
  color: string;
  parentId?: string;
  memberIds?: string[];
}
export interface Task {
  id: string;
  title: string;
  description: string;
  projectId: string;
  parentId?: string;
  owner: string;
  due: string;
  priority: 'Обычный' | 'Высокий';
  stage: Stage;
  createdAt: string;
  closedAt?: string;
  submittedAt?: string;
  ownerId?: string;
  collaboratorIds?: string[];
  tags?: string[];
  start?: string;
  acceptance?: string;
  blocks?: ('checklist' | 'tags')[];
  checklist?: { id: string; text: string; done: boolean }[];
  extraFields?: { id: string; label: string; value: string }[];
}
export interface Entry {
  id: string;
  taskId: string;
  text: string;
  at: string;
  kind: 'comment' | 'event';
}
export interface Attachment {
  id: string;
  taskId: string;
  title: string;
  url: string;
}
export interface Idea {
  id: string;
  text: string;
  at: string;
  taskId?: string;
}
export interface Source {
  id: string;
  title: string;
  url: string;
}
export interface Resource {
  id: string;
  projectId: string;
  taskId?: string;
  folderId?: string;
  title: string;
  kind: 'link' | 'file';
  url?: string;
  size?: number;
  mime?: string;
  at: string;
}
export interface DocumentFolder {
  id: string;
  projectId: string;
  title: string;
}
export interface State extends Business {
  resources?: Resource[];
  documentFolders?: DocumentFolder[];
  version: 2;
  projects: Project[];
  tasks: Task[];
  entries: Entry[];
  attachments: Attachment[];
  ideas: Idea[];
  sources: Source[];
}
export const uid = () => crypto.randomUUID();
export const now = () => new Date().toISOString();
export const dateKey = (date = new Date()) =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Moscow' }).format(date);
export const dateLabel = (value: string) =>
  value
    ? new Date(
        value.length === 10 ? value + 'T12:00:00+03:00' : value,
      ).toLocaleDateString('ru-RU', {
        day: 'numeric',
        month: 'short',
        timeZone: 'Europe/Moscow',
      })
    : 'Без срока';
export const overdue = (t: Task) =>
  !!t.due && t.due < dateKey() && !['Готово', 'На проверке'].includes(t.stage);
export function seed(): State {
  const date = (offset: number) =>
    dateKey(new Date(Date.now() + offset * 86400000));
  const tasks: Task[] = [
    {
      id: 't1',
      title: 'Собрать первый прототип',
      description:
        'Проверить основной путь: проект → задача → обсуждение → результат.',
      projectId: 'p1',
      owner: 'Я',
      due: date(0),
      priority: 'Высокий',
      stage: 'В работе',
      createdAt: now(),
    },
    {
      id: 't2',
      title: 'Продумать карточку задачи',
      description:
        'Подзадачи, ответственные, сроки, обсуждение и история в одном месте.',
      projectId: 'p1',
      owner: 'Я',
      due: date(1),
      priority: 'Обычный',
      stage: 'На проверке',
      createdAt: now(),
    },
    {
      id: 't3',
      title: 'Обновить сезонную подборку',
      description: 'Добавить новые букеты и проверить цены.',
      projectId: 'p2',
      owner: 'Я',
      due: date(2),
      priority: 'Обычный',
      stage: 'Входящие',
      createdAt: now(),
    },
    {
      id: 't4',
      title: 'Выбрать источники новостей',
      description: 'Собрать RSS по своей нише. Обновление без ИИ.',
      projectId: 'p3',
      owner: 'Я',
      due: '',
      priority: 'Обычный',
      stage: 'Входящие',
      createdAt: now(),
    },
    {
      id: 't5',
      title: 'Определить разделы приложения',
      description: 'Шесть разделов в нижнем меню.',
      projectId: 'p1',
      owner: 'Я',
      due: date(-1),
      priority: 'Обычный',
      stage: 'Готово',
      createdAt: now(),
      closedAt: now(),
    },
  ];
  return {
    ...seedBusiness(),
    version: 2,
    projects: [
      {
        id: 'p1',
        title: 'Мой супер-апп',
        description: 'Единое пространство для работы и жизни',
        color: '#007aff',
      },
      {
        id: 'p2',
        title: 'Цветочный сайт',
        description: 'Каталог, заказы и развитие магазина',
        color: '#ee8aa1',
      },
      {
        id: 'p3',
        title: 'Личное',
        description: 'Идеи и планы, которые важны мне',
        color: '#a389d4',
      },
    ],
    tasks,
    entries: [
      {
        id: 'e1',
        taskId: 't1',
        text: 'Задача перемещена в «В работе»',
        at: now(),
        kind: 'event',
      },
      {
        id: 'e2',
        taskId: 't2',
        text: 'Все обсуждения будем хранить рядом с задачей. Так контекст всегда под рукой.',
        at: now(),
        kind: 'comment',
      },
    ],
    attachments: [],
    ideas: [
      {
        id: 'i1',
        text: 'Собрать доходы и расходы по всем проектам в одном месте',
        at: now(),
      },
      {
        id: 'i2',
        text: 'Добавить еженедельный обзор завершенных задач',
        at: now(),
      },
    ],
    sources: [],
  };
}
export function changeStage(state: State, id: string, stage: Stage): State {
  const task = state.tasks.find((t) => t.id === id);
  if (!task || task.stage === stage) return state;
  return {
    ...state,
    tasks: state.tasks.map((t) =>
      t.id === id
        ? {
            ...t,
            stage,
            submittedAt: stage === 'На проверке' ? now() : t.submittedAt,
            closedAt: stage === 'Готово' ? now() : undefined,
          }
        : t,
    ),
    entries: [
      ...state.entries,
      {
        id: uid(),
        taskId: id,
        text: `Статус: ${task.stage} → ${stage}`,
        kind: 'event',
        at: now(),
      },
    ],
  };
}

export function migrate(data: unknown): State {
  const d = data as Record<string, unknown>;
  if (
    !d ||
    ![1, 2].includes(Number(d.version)) ||
    !['projects', 'tasks', 'entries', 'attachments', 'ideas', 'sources'].every(
      (k) => Array.isArray(d[k]),
    )
  )
    throw new Error('Неизвестное сохранение');
  if (
    d.version === 2 &&
    ![
      'employees',
      'kpis',
      'goals',
      'results',
      'payrolls',
      'articles',
      'posts',
      'audit',
    ].every((k) => Array.isArray(d[k]))
  )
    throw new Error('Неполное сохранение');
  const result = { ...seedBusiness(), ...d, version: 2 } as State;
  result.tasks = result.tasks.map((t) => ({
    ...t,
    stage:
      (t.stage as string) === 'В очереди'
        ? 'Входящие'
        : (t.stage as string) === 'На согласовании'
          ? 'На проверке'
          : t.stage,
    ownerId: t.ownerId || (t.owner === 'Я' ? 'me' : undefined),
  }));
  return result;
}
