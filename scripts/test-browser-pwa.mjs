import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';

const runtime = process.env.PLAYWRIGHT_MODULE_PATH;
if (!runtime) throw new Error('Set PLAYWRIGHT_MODULE_PATH to an installed playwright/index.mjs');
const { chromium } = await import(pathToFileURL(runtime).href);
// A disposable, non-incognito profile lets Chromium run its installability checks.
const context = await chromium.launchPersistentContext('', {
  channel: process.env.PLAYWRIGHT_CHANNEL ?? 'msedge',
  viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true,
});
const url = process.env.MOSSBELL_TEST_URL ?? 'http://127.0.0.1:4288/';

try {
  const page = context.pages()[0];
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const tap = selector => page.locator(selector).tap();
  const game = page.locator('[data-game-phase="playing"]');
  const position = () => game.evaluate(el => [el.dataset.playerX, el.dataset.playerY]);
  const openSettings = async () => {
    await tap('.gear-button');
    await page.locator('.settings-tabs').getByRole('button', { name: '설정', exact: true }).tap();
  };

  await page.goto(url);
  await page.waitForFunction(() => navigator.serviceWorker?.controller, null, { timeout: 15000 });
  const cdp = await context.newCDPSession(page);
  const manifest = await cdp.send('Page.getAppManifest');
  assert.deepEqual(manifest.errors, []);
  assert.deepEqual((await cdp.send('Page.getInstallabilityErrors')).installabilityErrors, []);
  const app = JSON.parse(manifest.data);
  assert.equal(app.name, 'Mossbell Farm');
  assert.equal(app.display, 'standalone');
  for (const icon of app.icons) {
    const dimensions = await page.evaluate(async src => {
      const image = new Image();
      image.src = src;
      await image.decode();
      return image.naturalWidth + 'x' + image.naturalHeight;
    }, icon.src);
    assert.equal(dimensions, icon.sizes);
  }
  assert(app.icons.some(icon => icon.purpose === 'maskable'));
  await tap('.intro-start:not(.is-continue)');
  await page.locator('[data-phaser-status="ready"]').waitFor();
  await tap('.touch-action');
  await page.locator('[data-dialogue-box]').waitFor();
  for (let i = 0; i < 8 && await page.locator('[data-dialogue-box]').count(); i++) await tap('.touch-action');
  await page.waitForSelector('[data-direction="down"]:enabled');

  // A captured thumb slides across the pad and changes direction without a second tap.
  const drag = async (type, direction) => {
    const { x, y, width, height } = await page.locator('[data-direction="' + direction + '"]').boundingBox();
    await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [{ x: x + width / 2, y: y + height / 2 }] });
  };
  const start = await position();
  await drag('touchStart', 'down');
  await drag('touchMove', 'right');
  await page.waitForSelector('[data-direction="right"][data-held="true"]');
  await page.waitForFunction(x => document.querySelector('[data-player-x]').dataset.playerX !== x, start[0], { timeout: 3000 });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  const saved = await position();
  assert.notEqual(saved[1], start[1]);

  await openSettings();
  await page.locator('[data-offline-state="idle"]').waitFor();
  const cacheKeys = () => page.evaluate(async () => {
    const cache = await caches.open('mossbell-farm-v1');
    return (await cache.keys()).map(request => new URL(request.url).pathname);
  });
  const initial = await cacheKeys();
  assert(!initial.some(path => path.endsWith('starfall-summit-winter.png')));
  await context.setOffline(true);
  await tap('[data-offline-state] button');
  await page.locator('[data-offline-state="error"]').waitFor({ timeout: 10000 });
  await context.setOffline(false);
  await tap('[data-offline-state] button');
  await page.locator('[data-offline-state="ready"]').waitFor({ timeout: 120000 });
  const complete = await cacheKeys();
  assert(complete.includes('/assets/expansion-v2/maps/starfall-summit-winter.png'));
  assert(!complete.some(path => path.includes('/source/')));
  await cdp.send('Network.clearBrowserCache');
  await context.setOffline(true);
  const response = await page.reload({ waitUntil: 'domcontentloaded' });
  assert(response.fromServiceWorker());
  await tap('.is-continue');
  await page.locator('[data-phaser-status="ready"]').waitFor();
  assert.deepEqual(await position(), saved);
  await openSettings();
  await page.locator('[data-offline-state="ready"]').waitFor();
  const range = await page.evaluate(async () => {
    const audio = await fetch('/assets/audio/night.mp3', { headers: { Range: 'bytes=12-31' } });
    return [audio.status, audio.headers.get('Content-Range'), (await audio.arrayBuffer()).byteLength];
  });
  assert.equal(range[0], 206);
  assert.match(range[1], /^bytes 12-31\//);
  assert.equal(range[2], 20);
  const kingdom = await page.goto(new URL('?scene=kingdom', url).href);
  assert(kingdom.fromServiceWorker());
  await page.locator('.touch-pad').waitFor({ timeout: 6000 }).catch(async error => {
    console.error(page.url(), await page.locator('body').innerText().then(t => t.slice(0, 100)), errors.slice(0, 4));
    throw error;
  });
  await page.locator('canvas').first().waitFor();
  assert.deepEqual(errors, []);
  console.log(`PWA passed: manifest, icons, touch, retry, ${initial.length} → ${complete.length} cached files, offline CONTINUE, range audio and Kingdom.`);
} finally {
  await context.close();
}
