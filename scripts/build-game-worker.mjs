import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// Generate from the finished Vite output so lazy chunks and public art share
// the same revision scheme. Never send production masters to players.
export function buildGameWorker(dir) {
  const files = {};
  const shell = [];
  const title = 'assets/art-remaster-v2/runtime/title/title-background.png';
  for (const file of readdirSync(dir, { recursive: true }).sort()) {
    const path = file.replaceAll('\\', '/');
    const core = path === 'index.html' || path === 'manifest.webmanifest' || path === title
      || /^icons\/.*\.png$/.test(path) || /^fonts\/.*\.woff2$/.test(path)
      || /^assets\/[^/]+\.(js|css)$/.test(path);
    if (!core && (!/^assets\/.*\.(png|json|mp3|wav)$/.test(path)
      || /\/(source|style|generated-sheets)\//.test(path))) continue;
    const bytes = readFileSync(join(dir, file));
    const url = path === 'index.html' ? '/' : encodeURI('/' + path);
    const rev = createHash('sha256').update(bytes).digest('hex').slice(0, 16);
    files[url] = { rev, size: bytes.length };
    if (core) shell.push(url);
  }
  const worker = readFileSync(new URL('./game-worker.js', import.meta.url), 'utf8');
  writeFileSync(join(dir, 'sw.js'),
    `const files = ${JSON.stringify(files)};\nconst shell = ${JSON.stringify(shell)};\n${worker}`);
}
