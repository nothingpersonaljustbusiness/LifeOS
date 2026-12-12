import { now, uid, type Resource, type State } from '../lib/model';
export function safeLink(value: string) {
  try {
    const u = new URL(value);
    return ['https:', 'http:'].includes(u.protocol) ? u.href : '';
  } catch {
    return '';
  }
}
export function addResource(state: State, resource: Resource): State {
  return {
    ...state,
    resources: [...(state.resources || []), resource],
    entries: resource.taskId
      ? [
          ...state.entries,
          {
            id: uid(),
            taskId: resource.taskId,
            text: `Добавлен ${resource.kind === 'file' ? 'файл' : 'ссылка'}: ${resource.title}`,
            kind: 'event',
            at: now(),
          },
        ]
      : state.entries,
  };
}
function database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open('lifeos-files', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('files');
    r.onsuccess = () => resolve(r.result);
    r.onerror = () =>
      reject(
        new Error(
          'Хранилище файлов недоступно. Используйте ссылку на Google Drive.',
        ),
      );
  });
}
export async function storeFile(id: string, file: File) {
  if (file.size > 20 * 1024 * 1024)
    throw new Error(
      'Максимум 20 МБ на файл. Для больших файлов добавьте ссылку.',
    );
  const db = await database();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('files', 'readwrite');
      tx.objectStore('files').put(file, id);
      tx.oncomplete = () => resolve();
      tx.onerror = () =>
        reject(
          new Error(
            'Не удалось сохранить файл: проверьте свободное место в браузере.',
          ),
        );
      tx.onabort = () => reject(new Error('Сохранение файла прервано.'));
    });
  } finally {
    db.close();
  }
}
export async function downloadFile(resource: Resource) {
  const db = await database();
  let file: Blob | undefined;
  try {
    file = await new Promise((resolve, reject) => {
      const r = db.transaction('files').objectStore('files').get(resource.id);
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(new Error('Не удалось прочитать файл.'));
    });
  } finally {
    db.close();
  }
  if (!file)
    throw new Error(
      'Файла нет на этом устройстве. Прикрепите его заново или используйте общую ссылку.',
    );
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = resource.title;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
