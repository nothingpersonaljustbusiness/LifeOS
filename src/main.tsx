import React, { lazy, Suspense } from 'react';
import ReactDOM from 'react-dom/client';
// Archived experiments are kept in source, but no longer form a second workspace.
if (/^\/lab(?:\/|$)/.test(location.pathname)) location.replace('/');
document.body.dataset.version = 'main';
const env = (import.meta as unknown as { env: Record<string, string> }).env;
const isTeam =
  /^\/team(?:\/|$)/.test(location.pathname) ||
  (location.pathname !== '/local/' &&
    !!env.VITE_SUPABASE_URL &&
    !!env.VITE_SUPABASE_ANON_KEY);
const App = isTeam
  ? lazy(() => import('./team/TeamApp'))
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
