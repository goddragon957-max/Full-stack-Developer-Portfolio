import { MossbellFarmGame } from './components/MossbellFarmGame';
import { lazy, Suspense } from 'react';

const HomesteadScenePilot = lazy(() => import('./components/HomesteadScenePilot').then(module => ({ default: module.HomesteadScenePilot })));

export function App() {
  return (
    <main data-app="mossbell-farm">
      {new URLSearchParams(window.location.search).get('scene') === 'homestead'
        ? <Suspense fallback={<div role="status">장면을 불러오는 중…</div>}><HomesteadScenePilot /></Suspense>
        : <MossbellFarmGame />}
    </main>
  );
}
