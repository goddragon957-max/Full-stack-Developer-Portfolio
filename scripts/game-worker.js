// The build prepends the files and shell lists. Keep unchanged assets across
// releases, and let open games finish before a new worker takes control.
const cacheName = 'mossbell-farm-v1';
const paths = Object.keys(files);
const key = path => self.location.origin + path + '?rev=' + files[path].rev;
const sizeOf = list => list.reduce((size, path) => size + files[path].size, 0);
const total = sizeOf(paths);

async function missingFiles(cache, list) {
  const stored = new Set((await cache.keys()).map(request => request.url));
  return list.filter(path => !stored.has(key(path)));
}

async function save(cache, path) {
  const response = await fetch(path, { cache: 'no-cache' });
  if (response.status !== 200 || (path !== '/' && response.headers.get('content-type')?.includes('text/html'))) {
    throw new Error('Failed to download ' + path);
  }
  await cache.put(key(path), response);
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    const missing = await missingFiles(cache, shell);
    await Promise.all(missing.map(path => save(cache, path)));
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    const current = new Set(paths.map(key));
    const stale = (await cache.keys()).filter(request => !current.has(request.url));
    await Promise.all(stale.map(request => cache.delete(request)));
    await self.clients.claim();
  })());
});

// Audio elements on mobile request partial files even when offline.
async function audioRange(response, header) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header);
  if (!match || !(match[1] || match[2])) return response;
  const blob = await response.blob();
  const start = match[1] ? Number(match[1]) : Math.max(0, blob.size - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(blob.size - 1, Number(match[2])) : blob.size - 1;
  if (start > end) return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + blob.size } });
  return new Response(blob.slice(start, end + 1, blob.type), {
    status: 206,
    headers: {
      'Accept-Ranges': 'bytes',
      'Content-Range': `bytes ${start}-${end}/${blob.size}`,
      'Content-Length': String(end - start + 1),
    },
  });
}

self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  const path = url.pathname === '/index.html' ? '/' : url.pathname;
  if (!files[path] || (path === '/' && request.mode !== 'navigate')) return;
  event.respondWith((async () => {
    const cached = await caches.match(key(path), { cacheName }).catch(() => undefined);
    if (cached) {
      const range = request.headers.get('range');
      return range ? audioRange(cached, range) : cached;
    }
    const response = await fetch(request);
    if (response.status === 200 && !response.headers.get('content-type')?.includes('text/html')) {
      const copy = response.clone();
      event.waitUntil(caches.open(cacheName).then(cache => cache.put(key(path), copy)).catch(() => {}));
    }
    return response;
  })());
});

let download;
const status = (state, remaining) => ({ type: 'mossbell-offline', state, remaining, total });

async function report(state, remaining) {
  const clients = await self.clients.matchAll();
  for (const client of clients) client.postMessage(status(state, remaining));
}

async function prepareOffline() {
  const cache = await caches.open(cacheName);
  const missing = await missingFiles(cache, paths);
  let remaining = sizeOf(missing);
  await report('saving', remaining);
  // Bound simultaneous requests and memory on phones. Completed batches
  // survive a disconnect and are skipped when the player retries.
  for (let i = 0; i < missing.length; i += 6) {
    const batch = missing.slice(i, i + 6);
    await Promise.all(batch.map(path => save(cache, path)));
    const previous = remaining;
    remaining -= sizeOf(batch);
    if (remaining && Math.ceil(100 * remaining / total) !== Math.ceil(100 * previous / total)) {
      await report('saving', remaining);
    }
  }
  await report('ready', 0);
}

self.addEventListener('message', event => {
  if (event.data === 'mossbell-save') {
    download ??= prepareOffline()
      .catch(() => report('error'))
      .finally(() => { download = undefined; });
    event.waitUntil(download);
  } else if (event.data === 'mossbell-status') {
    event.waitUntil((async () => {
      const cache = await caches.open(cacheName);
      const missing = await missingFiles(cache, paths);
      const remaining = sizeOf(missing);
      event.source.postMessage(status(download ? 'saving' : remaining ? 'idle' : 'ready', remaining));
    })().catch(() => event.source.postMessage(status('error'))));
  }
});
