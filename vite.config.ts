import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { buildGameWorker } from './scripts/build-game-worker.mjs';

export default defineConfig({
  plugins: [react(), tailwindcss(), {
    name: 'mossbell-offline',
    apply: 'build',
    writeBundle({ dir }) {
      buildGameWorker(dir);
    },
  }],
  server: {
    host: '0.0.0.0'
  },
  preview: {
    host: '0.0.0.0'
  }
});
