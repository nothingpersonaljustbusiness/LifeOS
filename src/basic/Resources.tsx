import { useState } from 'react';
import { FileText, Link2, Download, X, Plus } from 'lucide-react';
import { now, uid, type Resource, type State } from '../lib/model';
import type { Update } from '../components/TaskDetail';
import { addResource, downloadFile, safeLink, storeFile } from './resources';
export function ResourceAdder({
  projectId,
  taskId,
  folderId,
  update,
  kind,
  close,
}: {
  projectId: string;
  taskId?: string;
  folderId?: string;
  update: Update;
  kind: 'file' | 'link';
  close: () => void;
}) {
  const [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  return (
    <div className="resource-adder">
      {kind === 'file' ? (
        <>
          <label className="file-drop">
            <Plus size={20} />
            <span>{busy ? 'Сохраняем…' : 'Выбрать файл'}</span>
            <small>До 20 МБ · на этом устройстве</small>
            <input
              aria-label="Загрузить файл"
              type="file"
              disabled={busy}
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                setBusy(true);
                setError('');
                try {
                  const id = uid();
                  await storeFile(id, file);
                  update((s) =>
                    addResource(s, {
                      id,
                      projectId,
                      taskId,
                      folderId,
                      title: file.name,
                      kind: 'file',
                      size: file.size,
                      mime: file.type,
                      at: now(),
                    }),
                  );
                  close();
                } catch (err) {
                  setError((err as Error).message);
                } finally {
                  setBusy(false);
                }
              }}
            />
          </label>
          <p className="resource-note">
            Для общего доступа используйте ссылку Google Drive. В JSON-копию
            входят только названия файлов, сами файлы нужно сохранять отдельно.
          </p>
        </>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget),
              url = safeLink(String(f.get('url')));
            if (!url) {
              setError('Введите ссылку, начинающуюся с https:// или http://');
              return;
            }
            update((s) =>
              addResource(s, {
                id: uid(),
                projectId,
                taskId,
                folderId,
                title: String(f.get('title')).trim() || new URL(url).hostname,
                kind: 'link',
                url,
                at: now(),
              }),
            );
            close();
          }}
        >
          <input
            autoFocus
            name="url"
            aria-label="Адрес ссылки"
            placeholder="https://…"
            required
          />
          <input
            name="title"
            aria-label="Название ссылки"
            placeholder="Название (необязательно)"
            maxLength={160}
          />
          <button className="basic-primary">Добавить ссылку</button>
        </form>
      )}
      {error && (
        <p role="alert" className="detail-date-error">
          {error}
        </p>
      )}
      <button className="quiet-action" disabled={busy} onClick={close}>
        Отмена
      </button>
    </div>
  );
}
export function ResourceList({
  resources,
  state,
  update,
  moveFolders = false,
}: {
  resources: Resource[];
  state: State;
  update: Update;
  moveFolders?: boolean;
}) {
  const [error, setError] = useState('');
  return (
    <div className="resource-list">
      {resources.map((r) => (
        <div className="resource-row" key={r.id}>
          {r.kind === 'file' ? <FileText size={17} /> : <Link2 size={17} />}
          <div className="resource-name">
            {r.kind === 'link' && safeLink(r.url || '') ? (
              <a
                href={safeLink(r.url!)}
                target="_blank"
                rel="noopener noreferrer"
              >
                {r.title}
              </a>
            ) : (
              <button
                onClick={async () => {
                  try {
                    await downloadFile(r);
                    setError('');
                  } catch (e) {
                    setError((e as Error).message);
                  }
                }}
              >
                {r.title}
              </button>
            )}
            <small>
              {r.kind === 'file'
                ? `${Math.max(1, Math.round((r.size || 0) / 1024))} КБ · локальный файл`
                : new URL(safeLink(r.url || '') || 'https://invalid.local')
                    .hostname}
              {r.taskId ? ' · из задачи' : ''}
            </small>
          </div>
          {moveFolders && (
            <select
              aria-label={'Папка: ' + r.title}
              value={r.folderId || ''}
              onChange={(e) => {
                const folderId = e.target.value || undefined;
                update((s) => ({
                  ...s,
                  resources: (s.resources || []).map((item) =>
                    item.id === r.id ? { ...item, folderId } : item,
                  ),
                }));
              }}
            >
              <option value="">Без папки</option>
              {(state.documentFolders || [])
                .filter((f) => f.projectId === r.projectId)
                .map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.title}
                  </option>
                ))}
            </select>
          )}
          {r.kind === 'file' && (
            <button
              title="Скачать"
              aria-label={'Скачать: ' + r.title}
              onClick={async () => {
                try {
                  await downloadFile(r);
                  setError('');
                } catch (e) {
                  setError((e as Error).message);
                }
              }}
            >
              <Download size={14} />
            </button>
          )}
          <button
            aria-label={'Удалить: ' + r.title}
            onClick={() =>
              update((s) => ({
                ...s,
                resources: (s.resources || []).filter(
                  (item) => item.id !== r.id,
                ),
                entries: r.taskId
                  ? [
                      ...s.entries,
                      {
                        id: uid(),
                        taskId: r.taskId,
                        kind: 'event',
                        text: 'Удалено вложение: ' + r.title,
                        at: now(),
                      },
                    ]
                  : s.entries,
              }))
            }
          >
            <X size={14} />
          </button>
        </div>
      ))}
      {error && (
        <p role="alert" className="detail-date-error">
          {error}
        </p>
      )}
    </div>
  );
}
