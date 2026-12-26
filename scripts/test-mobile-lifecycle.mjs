import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';

// Reuse the same external browser runtime as test-browser-playability.mjs.
const runtime = process.env.PLAYWRIGHT_MODULE_PATH;
if (!runtime) throw new Error('Set PLAYWRIGHT_MODULE_PATH to an installed playwright/index.mjs');
const { chromium } = await import(pathToFileURL(runtime).href);
const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL ?? 'msedge' });
try {
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(process.env.MOSSBELL_TEST_URL ?? 'http://127.0.0.1:4193/');
  await page.getByRole('button', { name: 'NEW GAME' }).tap();
  const game = page.locator('[data-game-phase="playing"]');
  const down = page.locator('[data-direction="down"]');
  const position = () => game.evaluate(el => [el.dataset.playerX, el.dataset.playerY]);
  const clock = () => game.getAttribute('data-village-clock');
  await page.waitForFunction(() => document.querySelector('[data-direction="down"]:enabled'));
  const input = await page.context().newCDPSession(page);
  const { x, y, width, height } = await down.boundingBox();
  await input.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x + width / 2, y: y + height / 2 }] });
  await page.waitForFunction(() => document.querySelector('[data-player-walking="true"]'));
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.waitForSelector('[data-game-input-enabled="false"][data-player-walking="false"][data-audio-track="silent"]', { timeout: 3000 });
  const paused = await position();
  const pausedTime = await clock();
  const day = await game.getAttribute('data-village-day');
  await page.evaluate(() => {
    const now = Date.now;
    Date.now = () => now() + 180_000; // two village days in the background
    window.dispatchEvent(new Event('pagehide'));
  });
  await page.waitForTimeout(1200);
  assert.deepEqual(await position(), paused);
  assert.equal(await clock(), pausedTime);
  await page.evaluate(() => {
    window.dispatchEvent(new Event('pageshow'));
  });
  assert.equal(await game.getAttribute('data-game-input-enabled'), 'false', 'pageshow while hidden must not resume');
  await page.evaluate(() => {
    delete document.hidden;
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.waitForSelector('[data-game-input-enabled="true"]');
  await page.waitForFunction(time => document.querySelector('[data-village-clock]').dataset.villageClock !== time, pausedTime);
  assert.equal(await game.getAttribute('data-village-day'), day, 'returning must not advance through missed days');
  assert.deepEqual(await position(), paused, 'a cancelled touch must not restart on resume');
  await input.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
  await page.waitForSelector('[data-game-input-enabled="false"]');
  await page.evaluate(() => window.dispatchEvent(new Event('pageshow')));
  await page.waitForSelector('[data-game-input-enabled="true"]');
  await page.reload();
  await page.getByRole('button', { name: 'CONTINUE' }).tap();
  assert.deepEqual(await position(), paused, 'saved location must survive page suspension and reload');
  // Position the disposable save at the pond. A notification must not consume
  // the brief window to reel in a bite or silently award a catch.
  await page.addInitScript(key => {
    const world = JSON.parse(localStorage.getItem(key));
    world.positions['farm-village'] = { x: 11, y: 15, facing: 'right' };
    localStorage.setItem(key, JSON.stringify(world));
  }, await game.getAttribute('data-open-world-storage-key'));
  await page.reload();
  await page.getByRole('button', { name: 'CONTINUE' }).tap();
  await page.locator('[data-quick-tool="fishing-rod"]').tap();
  const interact = page.locator('[data-action="interact"]');
  await interact.tap();
  await page.waitForSelector('[data-fishing-state="bite"]', { timeout: 5000 });
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
  await page.waitForTimeout(1400);
  assert.equal(await game.getAttribute('data-fishing-state'), 'bite');
  await page.evaluate(() => window.dispatchEvent(new Event('pageshow')));
  await interact.tap();
  assert.equal(await game.getAttribute('data-fishing-catch-total'), '1');
  assert.deepEqual(errors, []);
  console.log('Mobile lifecycle passed: touch release, audio, clock, repeated suspend/resume, saved position and fishing.');
} finally {
  await browser.close();
}
