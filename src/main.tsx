import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import './styles.css';
import './game-ui.css';
import { EXPANDED_VILLAGE_ORIGIN, EXPANDED_VILLAGE_ENABLED } from './game/villageExpansion';
import { registerGameWorker } from './pwa';

if (EXPANDED_VILLAGE_ORIGIN && !EXPANDED_VILLAGE_ENABLED) {
  // Do not mount the smaller original world against this origin's expanded save.
  const destination = new URL(window.location.href);
  destination.searchParams.set('village', 'expanded');
  window.location.replace(destination.href);
} else {
  if (import.meta.env.PROD) registerGameWorker();
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
}
