import { useRef, useState } from 'react';
import { seed, migrate, type State } from './model';
const KEY = /^\/lab(?:\/|$)/.test(location.pathname)
  ? 'lifeos.lab.v1'
  : 'lifeos.v1';
export function useWorkspace() {
  const [initial] = useState(() => {
    let raw: string | null = null;
    try {
      raw = localStorage.getItem(KEY);
      if (!raw) return { state: seed(), error: '', recovery: null };
      const data = JSON.parse(raw);
      return { state: migrate(data), error: '', recovery: null };
    } catch {
      return {
        state: seed(),
        error:
          'Не удалось прочитать сохранение. Изменения заблокированы, исходное сохранение доступно в резервной копии в настройках.',
        recovery: raw ?? '',
      };
    }
  });
  const [state, setState] = useState<State>(initial.state);
  const [error, setError] = useState(initial.error);
  const current = useRef(state);
  function update(fn: (previous: State) => State) {
    if (initial.recovery !== null) return;
    const next = fn(current.current);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
      setError('');
    } catch {
      setError(
        'Не удалось сохранить изменения. Скачайте резервную копию, прежде чем закрыть страницу.',
      );
    }
    current.current = next;
    setState(next);
  }
  return {
    state,
    update,
    error,
    backup: initial.recovery ?? JSON.stringify(state, null, 2),
  };
}
export function download(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
