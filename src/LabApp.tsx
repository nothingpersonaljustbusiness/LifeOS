import { useState } from 'react';
import App from './App';
import { migrate, type State } from './lib/model';
import './style.css';
import './compact.css';
import './lab.css';
export default function LabApp() {
  const [copy, setCopy] = useState<State | null>(null);
  const [error, setError] = useState('');
  function prepare() {
    try {
      const raw = localStorage.getItem('lifeos.v1');
      if (!raw) {
        setError('В основной версии пока нет сохранения.');
        return;
      }
      setCopy(migrate(JSON.parse(raw)));
      setError('');
    } catch {
      setError('Не удалось прочитать основное сохранение.');
    }
  }
  function apply() {
    if (!copy) return;
    try {
      localStorage.setItem('lifeos.lab.v1', JSON.stringify(copy));
      location.reload();
    } catch {
      setError('Не удалось сохранить копию. Тестовые данные не изменены.');
    }
  }
  return (
    <>
      <div className="lab-banner">
        <b>Тестовая версия</b>
        <span>Отдельные данные · эксперименты</span>
        <button onClick={prepare}>Копировать основную</button>
        <a href="/">← Основная доска</a>
      </div>
      {copy && (
        <div className="lab-copy">
          Заменить тестовые данные копией основной версии ({copy.tasks.length}{' '}
          задач)? Основная не изменится.
          <button onClick={apply}>Заменить тестовые данные</button>
          <button onClick={() => setCopy(null)}>Отмена</button>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      <App />
    </>
  );
}
