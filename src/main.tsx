import React, { lazy, Suspense } from 'react';
import ReactDOM from 'react-dom/client';
const isLab = /^\/lab(?:\/|$)/.test(location.pathname);
document.body.dataset.version = isLab ? 'lab' : 'main';
const App = isLab
  ? lazy(() => import('./LabApp'))
  : lazy(() => import('./basic/BasicBoard'));
ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Suspense
      fallback={
        <p style={{ padding: 24, fontFamily: 'system-ui' }}>
          Открываем LifeOS…
        </p>
      }
    >
      <App />
    </Suspense>
  </React.StrictMode>,
);
