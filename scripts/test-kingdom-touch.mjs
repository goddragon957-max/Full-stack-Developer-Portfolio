import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';

const runtime = process.env.PLAYWRIGHT_MODULE_PATH;
if (!runtime) throw new Error('Set PLAYWRIGHT_MODULE_PATH to installed Playwright');
const { chromium } = await import(pathToFileURL(runtime).href);
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const url = new URL('?scene=kingdom', process.env.MOSSBELL_TEST_URL ?? 'http://127.0.0.1:4193/');
const landscape = { width: 844, height: 390 };
const errors = [];

try {
  const page = await browser.newPage({ viewport: landscape, isMobile: true, hasTouch: true });
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(url.href, { waitUntil: 'domcontentloaded' });
  const controls = page.locator('.touch-pad');
  const action = controls.locator('[data-action="interact"]');
  await controls.waitFor();
  assert.equal(await action.isDisabled(), true);

  const cdp = await page.context().newCDPSession(page);
  const hold = async direction => {
    const { x, y, width, height } = await controls.locator(`[data-direction="${direction}"]`).boundingBox();
    assert(width >= 44 && height >= 44);
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart', touchPoints: [{ x: x + width / 2, y: y + height / 2, id: 1 }],
    });
  };
  const release = () => cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });

  // Even taps shorter than a render frame should register a step.
  for (let i = 0; i < 8 && await action.isDisabled(); i++) {
    await controls.locator('[data-direction="up"]').tap();
  }
  await controls.locator('[data-action="interact"]:enabled').waitFor({ timeout: 1000 });
  await hold('down');
  await controls.locator('[data-action="interact"]:disabled').waitFor({ timeout: 3000 });
  await release();

  // Walk from the starting area to the central monument, without a warp.
  await hold('up');
  await controls.locator('[data-action="interact"]:enabled').waitFor({ timeout: 3000 });
  await page.waitForTimeout(130);
  await release();
  await action.tap();
  await page.getByRole('dialog').waitFor();
  assert.equal(await action.isDisabled(), true);
  await page.locator('.kp-close-btn').tap();

  // A held direction must not start moving again after the viewport changes.
  await hold('right');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(650);
  await release();
  assert.equal(await controls.isVisible(), true);
  assert.equal(await action.isEnabled(), true, 'movement continued after rotation');
  await page.locator('.kp-sidebar-toggle').tap();
  assert.equal(await controls.isVisible(), false);
  await page.locator('.kp-project-btn').first().tap();
  await action.tap();
  await page.getByRole('dialog').waitFor();
  await page.locator('.kp-close-btn').tap();
  await page.setViewportSize(landscape);
  await hold('down');
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
  await page.waitForTimeout(650);
  await release();
  assert.equal(await action.isEnabled(), true, 'movement continued after pagehide');
  await cdp.detach();

  const desktop = await browser.newPage();
  desktop.on('pageerror', error => errors.push(error.message));
  await desktop.goto(url.href, { waitUntil: 'domcontentloaded' });
  await desktop.locator('.kp-keyguide').waitFor();
  assert.equal(await desktop.locator('.touch-pad').count(), 0);
  await desktop.keyboard.down('ArrowUp');
  await desktop.locator('.kp-prompt-card').waitFor({ timeout: 3000 });
  await desktop.keyboard.up('ArrowUp');
  await desktop.keyboard.press('e');
  await desktop.getByRole('dialog').waitFor();
  assert.deepEqual(errors, []);
  console.log('Kingdom mobile movement, interaction, drawer, rotation, pagehide and desktop controls passed.');
} finally {
  await browser.close();
}
