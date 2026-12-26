import { MossbellFarmGame } from './components/MossbellFarmGame';
import { lazy, Suspense } from 'react';

const HomesteadScenePilot = lazy(() => import('./components/HomesteadScenePilot').then(module => ({ default: module.HomesteadScenePilot })));
const KingdomPilot = lazy(() => import('./components/KingdomPilot').then(module => ({ default: module.KingdomPilot })));

export function App() {
  const scene = new URLSearchParams(window.location.search).get('scene');
  return (
    <main data-app="mossbell-farm">
      {scene === 'homestead'
        ? <Suspense fallback={<div role="status">장면을 불러오는 중…</div>}><HomesteadScenePilot /></Suspense>
        : scene === 'kingdom'
          ? <Suspense fallback={<div role="status">왕국을 불러오는 중…</div>}><KingdomPilot /></Suspense>
          : <MossbellFarmGame />}
    </main>
  );
}
