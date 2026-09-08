import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import ts from 'typescript';

// Use an already installed Playwright runtime; no project dependency is added.
const runtime = process.env.PLAYWRIGHT_MODULE_PATH;
if (!runtime) throw new Error('Set PLAYWRIGHT_MODULE_PATH to an installed playwright/index.mjs');
const { chromium } = await import(pathToFileURL(runtime).href);
const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL ?? 'msedge', headless: true });
const baseUrl = process.env.MOSSBELL_TEST_URL ?? 'http://127.0.0.1:4193/';
const output = process.env.MOSSBELL_TEST_OUTPUT ?? '.omx/state/playability-v2';
mkdirSync(output, { recursive: true });
const results = [];
const errors = [];
const cancelledRequests = [];
const checkpoints = [];
const sessions = [];
const activity = { moves: 0, interactions: 0 };

// Domain data is used only to plan safe walking routes. All gameplay changes
// below go through real keyboard/touch input; no save or React state is injected.
const modules = new Map();
function gameModule(path) {
  const filename = resolve(path);
  if (filename.endsWith('villageExpansion.ts')) return { EXPANDED_VILLAGE_ENABLED: false };
  if (modules.has(filename)) return modules.get(filename).exports;
  const module = { exports: {} };
  modules.set(filename, module);
  const compiled = ts.transpileModule(readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  new Function('module', 'exports', 'require', compiled)(module, module.exports, name => gameModule(resolve(dirname(filename), `${name}.ts`)));
  return module.exports;
}
const world = gameModule('src/game/openWorld.ts');
const village = gameModule('src/game/villageLife.ts');
const layout = gameModule('src/game/villageLayout.ts');
const rooms = gameModule('src/game/interiorWorld.ts');
const foraging = gameModule('src/game/foragingLoop.ts');
const cavern = gameModule('src/game/mineCavern.ts');
const fishing = gameModule('src/game/fishingLoop.ts');
const sea = gameModule('src/game/seaRoute.ts');
const hunting = gameModule('src/game/huntingLoop.ts');
const { MOVE_INTERVAL_MS } = gameModule('src/game/movementInput.ts');
const directions = { up: [0, -1, 'w'], down: [0, 1, 's'], left: [-1, 0, 'a'], right: [1, 0, 'd'] };

async function check(name, operation) {
  try { await operation(); results.push({ name, passed: true }); console.log(`PASS ${name}`); }
  catch (error) { results.push({ name, passed: false, error: error.message }); console.error(`FAIL ${name}: ${error.message}`); }
}

async function createPage(mobile = false, record = false) {
  const viewport = mobile ? { width: 844, height: 390 } : { width: 1440, height: 900 };
  const context = await browser.newContext({ viewport, hasTouch: mobile, isMobile: mobile,
    recordVideo: record && process.env.MOSSBELL_VIDEO_DIR ? {dir:process.env.MOSSBELL_VIDEO_DIR,size:viewport} : undefined });
  const page = await context.newPage();
  page.on('pageerror', error => {
    const detail = `${mobile ? 'mobile' : 'desktop'} ${new Date().toISOString()}: ${error.stack ?? error.message}`;
    errors.push(detail);
    console.error(`PAGEERROR ${detail}`);
  });
  page.on('console', message => { if (['error', 'warning'].includes(message.type())) errors.push(message.text()); });
  page.on('requestfailed', request => {
    const failure = `${request.url()}: ${request.failure()?.errorText}`;
    if (request.failure()?.errorText === 'net::ERR_ABORTED') cancelledRequests.push(failure);
    else errors.push(failure);
  });
  await page.goto(baseUrl, { waitUntil: 'networkidle' });
  return { context, page };
}

const read = page => page.locator('[data-ui-pass="mossbell-farm-game"]').evaluate(element => ({ ...element.dataset }));
const ready = page => page.locator('[data-phaser-host][data-phaser-status="ready"]').waitFor({ state: 'visible' });
async function tap(page, selector) {
  const target = typeof selector === 'string' ? page.locator(selector) : selector;
  await target.scrollIntoViewIfNeeded();
  const box = await target.boundingBox();
  assert(box, `Visible touch target required: ${selector}`);
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
}

async function move(page, mobile, direction) {
  activity.moves++;
  if (mobile) await tap(page, `.touch-pad [data-direction="${direction}"]`);
  else await page.keyboard.press(directions[direction][2]);
  await page.waitForTimeout(MOVE_INTERVAL_MS + 30);
}
async function assertTouchTargets(page, width, height) {
  const boxes = await page.locator('.touch-directions button, .touch-action, .mobile-tool-strip button, .mobile-inventory-toggle, .gear-button, .mobile-quest-guide').evaluateAll(elements => elements.filter(element => {
    const style = getComputedStyle(element);
    const rect = element.getBoundingClientRect();
    return style.display !== 'none' && style.visibility !== 'hidden' && rect.width > 0 && rect.height > 0;
  }).map(element => {
    const r = element.getBoundingClientRect();
    return { name: element.getAttribute('aria-label') ?? element.className, x: r.x, y: r.y, width: r.width, height: r.height, right: r.right, bottom: r.bottom, reachable: element.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)) };
  }));
  for (const box of boxes) {
    assert(box.width >= 44 && box.height >= 44, `${box.name}: touch target below 44px`);
    assert(box.x >= 0 && box.y >= 0 && box.right <= width && box.bottom <= height, `${box.name}: clipped at ${width}x${height}`);
    assert(box.reachable, `${box.name}: covered by another element`);
  }
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const a = boxes[i], b = boxes[j];
    assert(a.right <= b.x || b.right <= a.x || a.bottom <= b.y || b.bottom <= a.y, `${a.name} overlaps ${b.name}`);
  }
}
async function action(page, mobile) {
  activity.interactions++;
  if (mobile) await tap(page, '.touch-action');
  else await page.keyboard.press('e');
  await page.waitForTimeout(80);
}
async function dismissDialogue(page, mobile) {
  for (let pageIndex = 0; pageIndex < 12; pageIndex++) {
    if (Number((await read(page)).dialoguePageCount) === 0) return;
    await action(page, mobile);
  }
  throw new Error('Dialogue did not close after its advertised page count');
}
async function tool(page, mobile, id) {
  await dismissDialogue(page, mobile);
  const selector = `[data-quick-tool="${id}"]`;
  if (mobile) await tap(page, selector); else await page.locator(selector).click();
  await page.waitForTimeout(60);
}
function blocked(state, x, y) {
  if (state.currentScene === 'interior') return x < 0 || y < 0 || x >= 24 || y >= 16 || rooms.isInteriorBlocked(state.currentInterior, x, y);
  if (x < 1 || y < 1 || x > 30 || y > 20 || world.isRegionBlocked(state.currentRegion, x, y)) return true;
  const gates = state.currentRegion === 'mine-foothill' ? [cavern.MINE_FOOTHILL_CAVERN_TRIGGER]
    : state.currentRegion === 'mossbell-cavern' ? [cavern.MINE_CAVERN_RETURN_TRIGGER]
      : state.currentRegion === 'river-coast' ? [sea.RIVER_COAST_DOCK_TRIGGER]
        : state.currentRegion === 'mossbell-sea' ? [sea.SEA_ROUTE_RETURN_TRIGGER] : [];
  if (gates.some(box => x >= box.x && y >= box.y && x < box.x + box.w && y < box.y + box.h)) return true;
  const post = world.FAST_TRAVEL_POSTS[state.currentRegion];
  if (post?.x === x && post?.y === y) return true;
  if (state.currentRegion !== 'farm-village') return false;
  if (village.isSolidRanchFenceCell(village.DEFAULT_RANCH_FENCE_PIECES, x, y)) return true;
  return Object.entries(layout.VILLAGE_PROP_LAYOUT).some(([id, box]) => id !== 'cropPatch' && x >= box.x && y >= box.y && x < box.x + box.w && y < box.y + box.h);
}
function route(state, x, y, avoided) {
  const start = [Number(state.playerX), Number(state.playerY)];
  const queue = [{ x: start[0], y: start[1], path: [] }];
  const seen = new Set([start.join(',')]);
  for (const current of queue) {
    if (current.x === x && current.y === y) return current.path;
    for (const [direction, [dx, dy]] of Object.entries(directions)) {
      const nextX = current.x + dx, nextY = current.y + dy, key = `${nextX},${nextY}`;
      if (seen.has(key) || avoided.has(key) || blocked(state, nextX, nextY)) continue;
      seen.add(key);
      queue.push({ x: nextX, y: nextY, path: [...current.path, direction] });
    }
  }
  throw new Error(`No walking route to ${state.currentRegion}/${state.currentInterior} ${x},${y}`);
}
async function walk(page, mobile, x, y) {
  await dismissDialogue(page, mobile);
  const avoided = new Set();
  for (let retry = 0; retry < 24; retry++) {
    const current = await read(page);
    let path;
    try { path = route(current, x, y, avoided); }
    catch (error) {
      if (avoided.size === 0) throw error;
      // A patrolling resident may briefly occupy a one-tile path. Retry real
      // input after it passes; never treat that temporary obstacle as terrain.
      await page.waitForTimeout(500);
      avoided.clear();
      continue;
    }
    let obstructed = false;
    for (const direction of path) {
      const before = await read(page);
      await move(page, mobile, direction);
      const after = await read(page);
      if (after.playerX === before.playerX && after.playerY === before.playerY) {
        const [dx, dy] = directions[direction];
        avoided.add(`${Number(before.playerX) + dx},${Number(before.playerY) + dy}`);
        obstructed = true;
        break;
      }
    }
    if (!obstructed) return;
  }
  throw new Error(`Walking remained blocked at ${x},${y}`);
}
async function checkpoint(page, name) {
  const state = await read(page);
  checkpoints.push({ name, at: new Date().toISOString(), state });
  console.log(`CHECKPOINT ${name} region=${state.currentRegion} quest=${state.questStage} day=${state.villageDay}`);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `${name}: horizontal overflow`);
}
async function approach(page, mobile, box, range = 1.8) {
  const state = await read(page);
  const candidates = [];
  for (let y = 1; y < 21; y++) for (let x = 1; x < 31; x++) {
    const distance = Math.hypot(Math.max(0, box.x - x, x - (box.x + box.w - 1)), Math.max(0, box.y - y, y - (box.y + box.h - 1)));
    if (distance > range || blocked(state, x, y)) continue;
    try { candidates.push({ x, y, score: distance * 100 + route(state, x, y, new Set()).length }); } catch { /* Try another reachable side. */ }
  }
  candidates.sort((a, b) => a.score - b.score);
  assert(candidates.length, `No reachable interaction approach to ${JSON.stringify(box)}`);
  const target = candidates[0];
  await walk(page, mobile, target.x, target.y);
  const dx = box.x + (box.w - 1) / 2 - target.x;
  const dy = box.y + (box.h - 1) / 2 - target.y;
  if (dx === 0 && dy === 0) return;
  await move(page, mobile, Math.abs(dx) > Math.abs(dy) ? dx < 0 ? 'left' : 'right' : dy < 0 ? 'up' : 'down');
}
async function use(page, mobile, selector) {
  const target = typeof selector === 'string' ? page.locator(selector) : selector;
  if (mobile) await tap(page, target); else await target.click();
}
async function arrive(page, region) {
  await page.locator(`[data-current-region="${region}"][data-region-transition="idle"]`).waitFor();
  await page.locator(`[data-phaser-active-region="${region}"]`).waitFor();
}
async function cross(page, mobile, x, y, direction, region) {
  await walk(page, mobile, x, y); await move(page, mobile, direction); await arrive(page, region);
}
async function collect(page, mobile, nodeId) {
  const node = foraging.FORAGE_NODES.find(item => item.id === nodeId);
  await approach(page, mobile, { ...node, w: 1, h: 1 }, 1.5);
  if (node.tool === 'pickaxe') await tool(page, mobile, 'pickaxe');
  assert.equal((await read(page)).nearbyObject, nodeId, `${nodeId} must be the advertised E target`);
  const count = Number((await read(page)).forageInventoryTotal);
  await action(page, mobile);
  assert(Number((await read(page)).forageInventoryTotal) > count, `${nodeId} was not collected`);
}
async function catchFish(page, mobile) {
  await tool(page, mobile, 'fishing-rod');
  const before = Number((await read(page)).fishingCatchTotal);
  await action(page, mobile);
  await page.locator('[data-fishing-state="bite"]').waitFor({ timeout: 5000 });
  await action(page, mobile);
  assert.equal(Number((await read(page)).fishingCatchTotal), before + 1);
  await page.locator('[data-fishing-state="idle"]').waitFor({ timeout: 3000 });
}
async function waitForInteriorTransition(page, direction, interiorId, capturePrefix = '') {
  const transition = `${direction}:${interiorId}`;
  const out = page.locator(`[data-ui-pass][data-interior-transition="${transition}"][data-interior-transition-phase="out"][data-game-input-enabled="false"]`);
  const incoming = page.locator(`[data-ui-pass][data-interior-transition="${transition}"][data-interior-transition-phase="in"][data-game-input-enabled="false"]`);
  await out.waitFor({ timeout: 1200 });
  if (capturePrefix) {
    await page.waitForTimeout(120);
    await page.screenshot({ path: `${output}/${capturePrefix}-transition-out.png` });
  }
  await incoming.waitFor({ timeout: 1200 });
  if (capturePrefix) await page.screenshot({ path: `${output}/${capturePrefix}-transition-in.png` });
  await page.locator('[data-ui-pass][data-interior-transition="idle"]').waitFor({ timeout: 1200 });
}
async function enterRoom(page, mobile, interiorId, capturePrefix = '') {
  await action(page, mobile);
  await waitForInteriorTransition(page, 'enter', interiorId, capturePrefix);
  assert.equal((await read(page)).currentInterior, interiorId);
}
async function leaveRoom(page, mobile) {
  await walk(page, mobile, 11, 14);
  await page.locator('[data-nearby-object="exitDoor"][data-game-input-enabled="true"]').waitFor();
  await page.waitForTimeout(60);
  let exitAttempts = 0;
  while ((await read(page)).currentScene === 'interior' && exitAttempts < 3) {
    const interiorId = (await read(page)).currentInterior;
    await action(page, mobile);
    exitAttempts++;
    await waitForInteriorTransition(page, 'leave', interiorId, exitAttempts === 1 ? `${mobile ? 'mobile' : 'desktop'}-${interiorId}-exit` : '');
  }
  assert.equal((await read(page)).currentScene, 'outside', `Exit ignored ${exitAttempts} real interaction inputs`);
  assert.equal(exitAttempts, 1, 'A stable exit must respond to one real interaction');
  console.log(`CHECKPOINT ${mobile ? 'mobile' : 'desktop'}-room-exit attempts=${exitAttempts}`);
  await ready(page);
  await dismissDialogue(page, mobile);
}
async function rest(page, mobile) {
  await walk(page, mobile, 4, 7); await move(page, mobile, 'up'); await enterRoom(page, mobile, 'farmhouse');
  assert.equal((await read(page)).currentInterior, 'farmhouse');
  await walk(page, mobile, 8, 8); await action(page, mobile);
  assert.match((await read(page)).villageClock, /^08:/);
  await leaveRoom(page, mobile);
}
async function firstQuest(mobile) {
  const { page, context } = await createPage(mobile,true);
  const mode = mobile ? 'mobile' : 'desktop';
  const startedAt = Date.now();
  const initialActivity = { ...activity };
  let sustainedCycles = 0;
  let completed = false;
  try {
    if (mobile) await tap(page, '.intro-start:not(.is-continue)'); else await page.locator('.intro-start:not(.is-continue)').click();
    await ready(page);
    await action(page, mobile);
    assert.equal((await read(page)).questStage, 'visit-seed-shop');
    await walk(page, mobile, 8, 7); await move(page, mobile, 'up'); await enterRoom(page, mobile, 'shop', `${mode}-shop-entry`);
    assert.equal((await read(page)).currentInterior, 'shop');
    await walk(page, mobile, 7, 8); await action(page, mobile);
    const buy = '[data-shop-seed="potato"] .buy-button';
    if (mobile) await tap(page, buy); else await page.locator(buy).click();
    assert.equal(await page.locator('.inventory-gold').getAttribute('data-gold'), '340');
    if (mobile) await tap(page, '.commerce-close'); else await page.locator('.commerce-close').click();
    await walk(page, mobile, 11, 14); await action(page, mobile); await ready(page);
    assert.equal((await read(page)).playerX, '8', 'Shop exit must return to the actual entrance');
    await checkpoint(page, `${mode}-seed-purchase`);

    await walk(page, mobile, 22, 10); await move(page, mobile, 'down');
    await tool(page, mobile, 'hoe'); await action(page, mobile);
    assert.equal((await read(page)).farmActionFeedback, 'till');
    await page.screenshot({ path: `${output}/${mode}-farm-till.png` });
    const growAndHarvest = async () => {
      await tool(page, mobile, 'seeds'); await action(page, mobile);
      assert.equal((await read(page)).farmActionFeedback, 'plant');
      await page.screenshot({ path: `${output}/${mode}-farm-plant.png` });
      await tool(page, mobile, 'watering-can'); await action(page, mobile);
      assert.equal((await read(page)).farmActionFeedback, 'water');
      await page.screenshot({ path: `${output}/${mode}-farm-water.png` });
      await page.waitForFunction(() => Number(document.querySelector('[data-ui-pass]').dataset.farmReadyCount) > 0, null, { timeout: 10000 });
      await dismissDialogue(page, mobile);
      await action(page, mobile);
      assert.equal((await read(page)).farmActionFeedback, 'harvest');
      await page.screenshot({ path: `${output}/${mode}-farm-harvest.png` });
    };
    await growAndHarvest();
    await walk(page, mobile, 21, 10); await move(page, mobile, 'down');
    await tool(page, mobile, 'hoe'); await action(page, mobile);
    assert.equal((await read(page)).farmPlotCount, '7', 'The empty field must become a real persisted plot');
    await growAndHarvest(); await growAndHarvest();
    assert.equal((await read(page)).harvestCount, '3');
    await checkpoint(page, `${mode}-three-harvests`);

    await walk(page, mobile, 8, 13); await move(page, mobile, 'up'); await enterRoom(page, mobile, 'barn');
    assert.equal((await read(page)).currentInterior, 'barn');
    assert.equal((await read(page)).questStage, 'return-to-board');
    assert.equal(await page.locator('.gear-button').isVisible(), false, 'Dialogue focus must hide settings');
    await dismissDialogue(page, mobile);
    if (mobile) await tap(page, '.gear-button'); else await page.locator('.gear-button').click();
    const paused = await read(page);
    await page.keyboard.press('ArrowUp'); await page.keyboard.press('e');
    assert.equal((await read(page)).playerY, paused.playerY, 'Interior menus must suspend keyboard movement');
    assert.equal((await read(page)).currentInterior, 'barn', 'Interior menus must suspend interaction');
    if (mobile) await tap(page, '.settings-close'); else await page.locator('.settings-close').click();
    await dismissDialogue(page, mobile); await leaveRoom(page, mobile);
    await walk(page, mobile, 12, 12); await move(page, mobile, 'right'); await action(page, mobile);
    assert.equal((await read(page)).questStage, 'complete');
    await checkpoint(page, `${mode}-first-quest-complete`);
    await page.waitForTimeout(200);
    await page.screenshot({ path: `${output}/${mode}-quest-complete.png` });

    await page.reload({ waitUntil: 'networkidle' });
    if (mobile) await tap(page, '.intro-start.is-continue'); else await page.locator('.intro-start.is-continue').click();
    await ready(page);
    assert.equal((await read(page)).questStage, 'complete');
    assert.equal((await read(page)).farmPlotCount, '7');
    await checkpoint(page, `${mode}-progress-restored`);
    await approach(page, mobile, layout.VILLAGE_PROP_LAYOUT.shippingBox, 2.4);
    assert.equal((await read(page)).nearbyObject, 'shippingBox');
    await action(page, mobile);
    const row = page.locator('[data-shipping-item^="crop:"]').first();
    await use(page, mobile, row.locator('button').last());
    assert.equal(await row.locator('.quantity-stepper b').innerText(), '1');
    await use(page, mobile, row.locator('button').first());
    assert.equal(await row.locator('.quantity-stepper b').innerText(), '0');
    await use(page, mobile, row.locator('button').last());
    const goldBeforeRest = Number(await page.locator('.inventory-gold').getAttribute('data-gold'));
    if (mobile) await tap(page, '.commerce-close'); else await page.locator('.commerce-close').click();
    await walk(page, mobile, 4, 7); await move(page, mobile, 'up'); await enterRoom(page, mobile, 'farmhouse');
    assert.equal((await read(page)).currentInterior, 'farmhouse');
    await walk(page, mobile, 8, 8);
    assert.equal((await read(page)).nearbyObject, 'farmhouseBed');
    const dayBeforeRest = Number((await read(page)).villageDay);
    await action(page, mobile);
    assert.equal(Number((await read(page)).villageDay), dayBeforeRest + 1);
    assert.match((await read(page)).villageClock, /^08:/, 'Rest must begin the next morning, not retain the old clock');
    assert(Number(await page.locator('.inventory-gold').getAttribute('data-gold')) > goldBeforeRest, 'Rest must settle the shipment');
    assert.equal((await read(page)).farmHarvestTotal, '2', 'Settlement must deduct the shipped crop once');
    await checkpoint(page, `${mode}-shipping-settlement`);
    await page.screenshot({ path: `${output}/${mode}-shipping-settlement.png` });
    await leaveRoom(page, mobile);

    await walk(page, mobile, 6, 15);
    if (process.argv.includes('--village-only')) {
      await walk(page, mobile, 3, 14); await move(page, mobile, 'up');
      await enterRoom(page, mobile, 'jun-cottage');
      await leaveRoom(page, mobile);
      assert.equal((await read(page)).playerX, '3');
      assert.equal((await read(page)).playerY, '14');
      await checkpoint(page, `${mode}-village-layout-clear`);
      await page.screenshot({path:`${output}/${mode}-village-layout-clear.png`});
      completed = true;
      return;
    }
    assert.equal((await read(page)).nearbyObject, 'chicken-1');
    await action(page, mobile); await dismissDialogue(page, mobile); await action(page, mobile);
    await checkpoint(page, `${mode}-animal-fed-and-petted`);
    await rest(page, mobile);
    await walk(page, mobile, 6, 15); await action(page, mobile);
    assert(Number((await read(page)).ranchProductTotal) >= 1, 'Cared-for livestock must yield a next-day product');
    await checkpoint(page, `${mode}-animal-product-collected`);
    await walk(page, mobile, 11, 15); await move(page, mobile, 'right');
    await catchFish(page, mobile);
    await checkpoint(page, `${mode}-pond-fishing`);
    await page.screenshot({ path: `${output}/${mode}-fishing.png` });

    await cross(page, mobile, 1, 8, 'left', 'whisper-forest');
    await collect(page, mobile, 'forest-herb');
    const hare = hunting.HUNTING_TRACKS.find(track => track.region === 'whisper-forest');
    await approach(page, mobile, { ...hare.position, w: 1, h: 1 }); await action(page, mobile);
    await approach(page, mobile, { ...hare.encounter, w: 1, h: 1 }); await action(page, mobile);
    assert((await read(page)).huntingJournal.includes('forest-hare'), 'Observation must add a real wildlife journal entry');
    await checkpoint(page, `${mode}-forest-forage-and-observation`);
    await page.screenshot({ path: `${output}/${mode}-forest.png` });
    await cross(page, mobile, 13, 1, 'up', 'river-coast');
    await checkpoint(page, `${mode}-river-coast`);
    await tool(page, mobile, 'watering-can');
    await approach(page, mobile, sea.RIVER_COAST_DOCK_TRIGGER, 3.2);
    assert.equal((await read(page)).nearbyObject, 'coastBoatDock');
    await action(page, mobile); await arrive(page, 'mossbell-sea');
    await walk(page, mobile, 10, 10);
    await checkpoint(page, `${mode}-sea-sailing`);
    await page.screenshot({ path: `${output}/${mode}-sea.png` });
    await walk(page, mobile, 6, 17); await move(page, mobile, 'left'); await action(page, mobile);
    await arrive(page, 'river-coast');
    await cross(page, mobile, 30, 14, 'right', 'mine-foothill');
    await collect(page, mobile, 'mine-stone-a');
    await collect(page, mobile, 'mine-iron');
    await approach(page, mobile, cavern.MINE_FOOTHILL_CAVERN_TRIGGER, 2.8);
    assert.equal((await read(page)).nearbyObject, 'mineCavernGate');
    assert.equal((await read(page)).interactionFocus, 'entity');
    await action(page, mobile); await arrive(page, 'mossbell-cavern');
    await collect(page, mobile, 'cavern-copper');
    const beetle = hunting.HUNTING_TRACKS.find(track => track.region === 'mossbell-cavern');
    await approach(page, mobile, { ...beetle.position, w: 1, h: 1 }); await action(page, mobile);
    await approach(page, mobile, { ...beetle.encounter, w: 1, h: 1 }); await action(page, mobile);
    assert((await read(page)).huntingJournal.includes('crystal-beetle'));
    await checkpoint(page, `${mode}-cavern-mining-and-observation`);
    await page.screenshot({ path: `${output}/${mode}-cavern.png` });
    await page.reload({ waitUntil: 'networkidle' });
    await use(page, mobile, '.intro-start.is-continue'); await arrive(page, 'mossbell-cavern');
    assert((await read(page)).huntingJournal.includes('crystal-beetle'));
    await walk(page, mobile, 5, 17); await move(page, mobile, 'left'); await action(page, mobile); await arrive(page, 'mine-foothill');
    await cross(page, mobile, 12, 20, 'down', 'farm-village');
    await checkpoint(page, `${mode}-complete-region-loop`);

    for (const [building, approachX] of [['hana-cottage', 18], ['jun-cottage', 5]]) {
      if (building === 'hana-cottage') { await walk(page, mobile, approachX, 7); await move(page, mobile, 'up'); }
      else { await walk(page, mobile, approachX, 12); await move(page, mobile, 'left'); }
      await enterRoom(page, mobile, building);
      assert.equal((await read(page)).currentInterior, building);
      await page.reload({ waitUntil: 'networkidle' }); await use(page, mobile, '.intro-start.is-continue');
      assert.equal((await read(page)).currentInterior, building);
      await leaveRoom(page, mobile);
    }
    await use(page, mobile, '.gear-button');
    for (const [tab, panel] of [['map','[data-map-panel]'], ['journal','[data-journal-panel]'], ['calendar','[data-calendar-panel]'], ['audio','[data-audio-panel]'], ['setup','[data-setup-panel]'], ['reset','[data-reset-panel]']]) {
      await use(page, mobile, page.locator('.settings-tabs button').filter({ hasText: new RegExp(`^${tab}$`, 'i') }));
      assert(await page.locator(panel).isVisible(), `${tab} menu must be visible`);
      if (tab === 'calendar') assert.equal(await page.locator('[data-calendar-day]').count(), 7);
      if (tab === 'setup') {
        const day = (await read(page)).villageDay;
        for (const mode of ['DAY', 'NIGHT', 'AUTO']) {
          await use(page, mobile, page.locator('[data-time-mode-control] button').filter({ hasText: new RegExp(`^${mode}$`) }));
          assert.equal((await read(page)).villageDay, day, 'Lighting mode must not advance the date');
        }
      }
      await checkpoint(page, `${mode}-menu-${tab}`);
    }
    await use(page, mobile, '.settings-close');
    for (const tab of ['bag', 'farm', 'ranch', 'forage']) {
      await use(page, mobile, '.mobile-inventory-toggle');
      await page.locator('[data-ui-pass][data-mobile-inventory-open="true"]').waitFor();
      await page.waitForTimeout(220);
      await use(page, mobile, `.inventory-tabs [data-inventory-tab="${tab}"]`);
      await page.locator(`[data-ui-pass][data-inventory-tab="${tab}"]`).waitFor();
      assert.equal((await read(page)).inventoryTab, tab);
      await use(page, mobile, '.mobile-inventory-close');
    }
    for (const path of ['assets/art-remaster-v2/runtime/first-route/mailbox.png', 'assets/art-remaster-v2/runtime/first-route/quest-board.png']) {
      const asset = await context.request.get(`${baseUrl}${path}`);
      assert.equal(asset.status(), 200);
    }
    await checkpoint(page, `${mode}-all-systems`);
    await page.screenshot({ path: `${output}/${mode}-final.png` });
    if (mobile && process.argv.includes('--soak')) {
      // Keep doing ordinary paid gameplay, rather than padding the timer with
      // idle waits or granting inventory, dates, movement, or quest progress.
      while (Date.now() - startedAt < 10 * 60 * 1000) {
        await tool(page, mobile, 'watering-can');
        await walk(page, mobile, 8, 7); await move(page, mobile, 'up'); await enterRoom(page, mobile, 'shop');
        assert.equal((await read(page)).currentInterior, 'shop');
        await walk(page, mobile, 7, 8); await action(page, mobile);
        const goldBeforeBuy = Number(await page.locator('.inventory-gold').getAttribute('data-gold'));
        await use(page, mobile, '[data-shop-seed="potato"] .buy-button');
        assert(Number(await page.locator('.inventory-gold').getAttribute('data-gold')) < goldBeforeBuy);
        await use(page, mobile, '.commerce-close'); await leaveRoom(page, mobile);
        await walk(page, mobile, 21, 10); await move(page, mobile, 'down');
        const cropsBefore = Number((await read(page)).farmHarvestTotal);
        await growAndHarvest();
        assert.equal(Number((await read(page)).farmHarvestTotal), cropsBefore + 1);
        assert.equal((await read(page)).farmPlotCount, '7');
        await walk(page, mobile, 11, 15); await move(page, mobile, 'right');
        await catchFish(page, mobile);
        await tool(page, mobile, 'watering-can');
        await approach(page, mobile, layout.VILLAGE_PROP_LAYOUT.shippingBox, 2.4); await action(page, mobile);
        const shipment = page.locator('[data-shipping-item^="crop:"]').first();
        await use(page, mobile, shipment.locator('button').last());
        assert.equal(await shipment.locator('.quantity-stepper b').innerText(), '1');
        const goldBeforeSettlement = Number(await page.locator('.inventory-gold').getAttribute('data-gold'));
        await use(page, mobile, '.commerce-close'); await rest(page, mobile);
        assert.equal(Number((await read(page)).farmHarvestTotal), cropsBefore);
        assert(Number(await page.locator('.inventory-gold').getAttribute('data-gold')) > goldBeforeSettlement);
        sustainedCycles++;
        if (sustainedCycles % 3 === 0) {
          const beforeReload = await read(page);
          await page.reload({ waitUntil: 'networkidle' });
          await use(page, mobile, '.intro-start.is-continue'); await ready(page);
          const restored = await read(page);
          for (const key of ['questStage', 'farmPlotCount', 'farmHarvestTotal', 'fishingCatchTotal', 'villageDay']) assert.equal(restored[key], beforeReload[key], `${key} did not survive sustained-play reload`);
        }
        await checkpoint(page, `mobile-sustained-cycle-${sustainedCycles}`);
      }
      assert(Date.now() - startedAt >= 600000);
      await checkpoint(page, 'mobile-ten-minute-session');
      await page.screenshot({ path: `${output}/mobile-ten-minute-session.png` });
    }
    completed = true;
  } catch (error) {
    await checkpoint(page, `${mode}-failure`);
    await page.screenshot({ path: `${output}/${mode}-failure.png` });
    throw error;
  } finally {
    const video = page.video();
    await context.close();
    sessions.push({ mode, viewport: mobile ? '844x390 touch' : '1440x900 keyboard', completed, durationMs: Date.now() - startedAt, moves: activity.moves - initialActivity.moves, interactions: activity.interactions - initialActivity.interactions, sustainedCycles, recording:video ? await video.path() : null });
  }
}

try {
  await check('iron mining has an approach outside the cavern entry range', async () => {
    const iron = foraging.FORAGE_NODES.find(node => node.id === 'mine-iron');
    const gate = cavern.MINE_FOOTHILL_CAVERN_TRIGGER;
    const accessible = [];
    for (let y = iron.y - 1; y <= iron.y + 1; y++) for (let x = iron.x - 1; x <= iron.x + 1; x++) {
      const gateDistance = Math.hypot(Math.max(0, gate.x - x, x - (gate.x + gate.w - 1)), Math.max(0, gate.y - y, y - (gate.y + gate.h - 1)));
      if (!world.isRegionBlocked('mine-foothill', x, y) && gateDistance > gate.range) accessible.push({ x, y });
    }
    assert(accessible.length > 0, 'Every reachable iron approach triggers the cavern instead of mining');
  });
  const desktop = await createPage();
  await desktop.page.waitForTimeout(2500);
  const started = Date.now();
  await desktop.page.locator('.intro-start:not(.is-continue)').click();
  await ready(desktop.page);
  await check('title idle time does not advance the new game clock', async () => {
    const current = await read(desktop.page);
    const [hours, minutes] = current.villageClock.split(':').map(Number);
    const maxMinutes = 480 + (Date.now() - started) * 1440 / 90000 + 20;
    assert(hours * 60 + minutes <= maxMinutes, `NEW GAME started at ${current.villageClock} after waiting at the title`);
    assert.equal(current.villageDay, '1');
  });
  const spawn = await read(desktop.page);
  await desktop.page.keyboard.press('ArrowRight');
  await desktop.page.waitForTimeout(180);
  await desktop.page.reload({ waitUntil: 'networkidle' });
  await desktop.page.locator('.intro-start:not(.is-continue)').focus();
  await desktop.page.keyboard.press('Enter');
  await ready(desktop.page);
  await check('focused NEW GAME uses native keyboard activation instead of CONTINUE', async () => {
    const current = await read(desktop.page);
    assert.equal(current.playerX, spawn.playerX);
    assert.equal(current.playerY, spawn.playerY);
    assert.equal(current.questStage, 'not-started');
  });
  await desktop.page.screenshot({ path: `${output}/lifecycle-desktop.png` });
  await desktop.page.setViewportSize({ width: 844, height: 390 });
  await desktop.page.waitForTimeout(200);
  await check('desktop landscape uses a full-width cover camera without touch controls', async () => {
    const state = await read(desktop.page);
    assert.equal(state.inventoryMode, 'overlay-drawer');
    assert.equal(Number(state.inventoryRailWidth), 0);
    assert.equal(state.sidebarVisible, 'false');
    const camera = await desktop.page.locator('[data-phaser-canvas]').evaluate(canvas => ({ width: canvas.width, height: canvas.height, zoom: Number(canvas.dataset.phaserCameraZoom), mode: canvas.dataset.phaserCameraMode }));
    assert.equal(camera.width, 844);
    assert.equal(camera.mode, 'dead-zone-follow');
    assert(Math.abs(camera.zoom - Math.max(1, camera.width / 1024, camera.height / 704)) < .001);
    assert.equal(await desktop.page.locator('.touch-pad').isVisible(), false, 'Desktop must not expose touch controls merely because BAG uses a drawer');
    assert.equal(await desktop.page.locator('.mobile-inventory-toggle').isVisible(), true, 'Desktop must expose the compact BAG trigger');
    assert.equal(await desktop.page.locator('.game-objective-chip').isVisible(), true);
    const tools = await desktop.page.locator('.mobile-tool-strip').boundingBox();
    assert.equal(await desktop.page.locator('.dialogue-box').count(), 0, 'Idle play must not show a narration ribbon');
    assert.equal(Number(state.dialogueBarHeight), 0);
    assert(tools.y + tools.height <= 390 && 390 - tools.y - tools.height < 20, 'Desktop tools must dock at the bottom edge when dialogue is closed');
  });
  await desktop.context.close();

  const mobile = await createPage(true);
  await tap(mobile.page, '.intro-start:not(.is-continue)');
  await ready(mobile.page);
  await check('touch landscape uses a full-width world and a closed inventory drawer', async () => {
    const state = await read(mobile.page);
    assert.equal(state.controlLayout, 'touch-landscape');
    assert.equal(state.inventoryMode, 'overlay-drawer');
    assert.equal(Number(state.inventoryRailWidth), 0);
    assert.equal(state.mobileInventoryOpen, 'false');
    const canvas = await mobile.page.locator('[data-phaser-canvas]').boundingBox();
    assert.equal(canvas.width, 844);
    assert(canvas.height >= 280, `The landscape map is only ${canvas.height}px tall`);
  });
  await check('landscape thumb controls and quick tools are reachable without overlap', async () => {
    const boxes = await mobile.page.locator('.touch-directions button, .touch-action, .mobile-tool-strip button, .mobile-inventory-toggle, .gear-button, .mobile-quest-guide').evaluateAll(elements => elements.map(element => {
      const r = element.getBoundingClientRect();
      return { name: element.getAttribute('aria-label') ?? element.className, x: r.x, y: r.y, width: r.width, height: r.height, right: r.right, bottom: r.bottom, reachable: element.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)) };
    }));
    for (const box of boxes) {
      assert(box.width >= 44 && box.height >= 44, `${box.name}: touch target below 44px`);
      assert(box.x >= 0 && box.y >= 0 && box.right <= 844 && box.bottom <= 390, `${box.name}: clipped`);
      assert(box.reachable, `${box.name}: covered by another element`);
    }
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i], b = boxes[j];
      assert(a.right <= b.x || b.right <= a.x || a.bottom <= b.y || b.bottom <= a.y, `${a.name} overlaps ${b.name}`);
    }
    const dpad = await mobile.page.locator('.touch-directions').boundingBox();
    const action = await mobile.page.locator('.touch-action').boundingBox();
    assert(dpad.x < 80, 'The direction pad must sit under the left thumb');
    assert(action.x + action.width > 764, 'The action button must sit under the right thumb');
  });
  await mobile.page.screenshot({ path: `${output}/mobile-landscape-ready.png` });
  await tap(mobile.page, '.touch-action');
  await mobile.page.waitForTimeout(180);
  await check('paged dialogue locks movement but keeps the action button available', async () => {
    const state = await read(mobile.page);
    assert.equal(state.dialoguePage, '1');
    assert(Number(state.dialoguePageCount) > 1);
    assert.equal(state.gameInputEnabled, 'false');
    assert.equal(Number(state.dialogueBarHeight), 64);
    assert(await mobile.page.locator('.touch-directions [data-direction="right"]').isDisabled());
    assert.equal(await mobile.page.locator('.touch-directions').isVisible(), false);
    assert.equal(await mobile.page.locator('.mobile-tool-strip').isVisible(), false);
    assert.equal(await mobile.page.locator('.mobile-quest-guide').isVisible(), false);
    assert.equal(await mobile.page.locator('.gear-button').isVisible(), false);
    assert.equal(await mobile.page.locator('.mobile-inventory-toggle').isVisible(), false);
    assert.equal(await mobile.page.locator('.touch-action').isDisabled(), false);
    assert.equal(await mobile.page.locator('.item-pickup-toast').isVisible(), false, 'Dialogue must own the feedback lane while open');
  });
  await check('mobile canvas camera matches the resized dialogue viewport', async () => {
    const size = await mobile.page.locator('[data-phaser-canvas]').evaluate(canvas => {
      const gl = canvas.getContext('webgl');
      return { width: canvas.width, height: canvas.height, cssWidth: canvas.clientWidth, cssHeight: canvas.clientHeight, hostHeight: canvas.parentElement.clientHeight, dialogue: document.querySelector('[data-ui-pass]').dataset.dialogueBarHeight, cameraWidth: Number(canvas.dataset.phaserCameraWidth), cameraHeight: Number(canvas.dataset.phaserCameraHeight), viewport: gl ? Array.from(gl.getParameter(gl.VIEWPORT)) : null };
    });
    assert.equal(size.cameraWidth, size.width, JSON.stringify(size));
    assert.equal(size.cameraHeight, size.height, JSON.stringify(size));
    assert.equal(size.width, size.cssWidth, JSON.stringify(size));
    assert.equal(size.height, size.cssHeight, JSON.stringify(size));
    if (size.viewport) assert.deepEqual(size.viewport, [0, 0, size.width, size.height], JSON.stringify(size));
  });
  await mobile.page.screenshot({ path: `${output}/mobile-dialogue-resize.png` });
  await dismissDialogue(mobile.page, true);
  await check('mobile world keeps a readable tile scale', async () => {
    const zoom = Number(await mobile.page.locator('[data-phaser-canvas]').getAttribute('data-phaser-camera-zoom'));
    assert(zoom * 32 >= 28, `A mobile tile is only ${(zoom * 32).toFixed(1)} CSS pixels wide`);
  });
  const right = '.touch-pad button[data-direction="right"], .touch-pad > button:nth-child(4)';
  await check('holding a touch direction advances several tiles and release stops', async () => {
    const before = await read(mobile.page);
    const box = await mobile.page.locator(right).first().boundingBox();
    assert(box);
    const cdp = await mobile.context.newCDPSession(mobile.page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }] });
    await mobile.page.waitForTimeout(MOVE_INTERVAL_MS * 3 + 50);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await mobile.page.waitForTimeout(MOVE_INTERVAL_MS + 30);
    const after = await read(mobile.page);
    assert(Number(after.playerX) - Number(before.playerX) >= 3, 'A held direction only performs one step');
    const stoppedX = after.playerX;
    await mobile.page.waitForTimeout(MOVE_INTERVAL_MS + 90);
    assert.equal((await read(mobile.page)).playerX, stoppedX, 'Touch movement continued after release');
    await cdp.detach();
  });
  await check('Space activates a focused direction button without interacting with the world', async () => {
    const before = await read(mobile.page);
    await mobile.page.locator('.touch-directions [data-direction="right"]').focus();
    await mobile.page.keyboard.press('Space');
    await mobile.page.waitForTimeout(MOVE_INTERVAL_MS + 30);
    const after = await read(mobile.page);
    assert.equal(after.currentScene, before.currentScene);
    assert.equal(Number(after.playerX), Number(before.playerX) + 1);
  });
  await check('rotation preserves the play session and gives a portrait orientation hint', async () => {
    const before = await read(mobile.page);
    await mobile.page.setViewportSize({ width: 390, height: 844 });
    await mobile.page.waitForTimeout(240);
    assert.equal((await read(mobile.page)).controlLayout, 'touch-portrait');
    assert(await mobile.page.locator('[data-orientation-hint]').isVisible());
    await checkpoint(mobile.page, 'mobile-portrait-rotation');
    await mobile.page.screenshot({ path: `${output}/mobile-portrait-rotation.png` });
    await mobile.page.setViewportSize({ width: 844, height: 390 });
    await mobile.page.waitForTimeout(240);
    const after = await read(mobile.page);
    assert.equal(after.controlLayout, 'touch-landscape');
    for (const field of ['playerX', 'playerY', 'currentRegion', 'currentInterior', 'questStage', 'selectedGameTool']) assert.equal(after[field], before[field], `${field} changed on rotation`);
    assert.equal(await mobile.page.locator('[data-orientation-hint]').count(), 0);
  });
  await check('rotation releases a held touch direction', async () => {
    const box = await mobile.page.locator('.touch-directions [data-direction="left"]').boundingBox();
    const cdp = await mobile.context.newCDPSession(mobile.page);
    try {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }] });
      await mobile.page.waitForTimeout(40);
      await mobile.page.setViewportSize({ width: 390, height: 844 });
      await mobile.page.waitForTimeout(180);
      const stopped = await read(mobile.page);
      await mobile.page.waitForTimeout(MOVE_INTERVAL_MS + 110);
      const after = await read(mobile.page);
      assert.equal(after.playerX, stopped.playerX);
      assert.equal(after.playerY, stopped.playerY);
    } finally {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await cdp.detach();
      await mobile.page.setViewportSize({ width: 844, height: 390 });
    }
  });
  // A failed assertion must not leave the following gates in portrait mode.
  await mobile.page.setViewportSize({ width: 844, height: 390 });
  await mobile.page.waitForTimeout(180);
  await check('closing the touch inventory restores focus and makes hidden controls inert', async () => {
    await tap(mobile.page, '.mobile-inventory-toggle');
    assert.equal((await read(mobile.page)).mobileInventoryOpen, 'true');
    await mobile.page.locator('.mobile-inventory-close').focus();
    await mobile.page.keyboard.press('Enter');
    assert.equal((await read(mobile.page)).mobileInventoryOpen, 'false');
    assert(await mobile.page.locator('#mossbell-inventory').evaluate(element => element.inert));
    assert(await mobile.page.locator('.mobile-inventory-toggle').evaluate(element => element === document.activeElement));
  });
  await tap(mobile.page, '.gear-button');
  await check('mobile menu blocks touch movement', async () => {
    assert(await mobile.page.locator(right).first().isDisabled(), 'Menu must disable the direction buttons');
    const before = await read(mobile.page);
    await tap(mobile.page, right);
    const after = await read(mobile.page);
    assert.equal(after.playerX, before.playerX);
    assert.equal(after.playerY, before.playerY);
  });
  await mobile.page.screenshot({ path: `${output}/lifecycle-mobile.png` });
  await mobile.context.close();
  for (const [width, height] of [[568, 256], [480, 320], [768, 1024], [390, 844]]) {
    await check(`${width}x${height} touch targets remain usable with dialogue open`, async () => {
      const small = await createPage(true);
      try {
        await small.page.setViewportSize({ width, height });
        await tap(small.page, '.intro-start:not(.is-continue)'); await ready(small.page);
        await action(small.page, true); await small.page.waitForTimeout(180);
        await small.page.screenshot({ path: `${output}/touch-${width}x${height}-dialogue.png` });
        await assertTouchTargets(small.page, width, height);
        const dialogueTextFits = await small.page.locator('.dialogue-box.is-open').evaluate(box => [...box.querySelectorAll('p')].every(line => line.getBoundingClientRect().bottom <= box.getBoundingClientRect().bottom));
        assert(dialogueTextFits, 'Open dialogue text is clipped');
        assert.equal(await small.page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
        if (height > width) {
          assert.equal(await small.page.locator('.gear-button').isVisible(), false, 'Dialogue focus must hide portrait settings');
          await dismissDialogue(small.page, true);
          await tap(small.page, '.gear-button');
          await small.page.screenshot({ path: `${output}/touch-${width}x${height}-menu.png` });
          assert.equal(await small.page.locator('[data-orientation-hint]').count(), 0, 'Portrait rotation hint must not cover an open panel');
          await tap(small.page, '.settings-close');
        }
        await dismissDialogue(small.page, true);
        await tap(small.page, '.mobile-inventory-toggle');
        await small.page.setViewportSize(width > height ? { width: 390, height: 844 } : { width: 844, height: 390 });
        await small.page.waitForTimeout(180);
        assert.equal((await read(small.page)).mobileInventoryOpen, 'true', 'The drawer must remain open when the phone rotates');
        await small.page.keyboard.press('Escape');
        await small.page.locator('[data-mobile-inventory-open="false"]').waitFor();
        assert.equal((await read(small.page)).mobileInventoryOpen, 'false', 'Escape must close the rotated drawer');
        assert(await small.page.locator('.mobile-inventory-toggle').evaluate(element => element === document.activeElement));
        await tap(small.page, '.mobile-inventory-toggle');
        const drawer = await small.page.locator('#mossbell-inventory').boundingBox();
        await small.page.touchscreen.tap(Math.max(8, drawer.x / 2), small.page.viewportSize().height / 2);
        await small.page.locator('[data-mobile-inventory-open="false"]').waitFor();
        assert.equal((await read(small.page)).mobileInventoryOpen, 'false', 'Tapping the visible scrim must close the drawer');
        for (let tab = 0; tab < 8; tab++) {
          await small.page.keyboard.press('Tab');
          assert.equal(await small.page.locator('#mossbell-inventory').evaluate(element => element.contains(document.activeElement)), false, 'Tab entered the hidden drawer');
        }
      } finally { await small.context.close(); }
    });
  }
  if (process.argv.includes('--full') || process.argv.includes('--soak')) {
    if (process.argv.includes('--full') && !process.argv.includes('--mobile-only')) await check('desktop first quest uses real purchases, expanded farming, three harvests, interiors and persistence', () => firstQuest(false));
    if (!process.argv.includes('--desktop-only')) await check(process.argv.includes('--soak') ? 'mobile landscape sustains ten minutes of real farming, fishing, shipping, and exploration' : 'mobile first quest completes with touch controls and quick tools', () => firstQuest(true));
  }
  await check('no console errors, warnings, or non-cancellation network failures', async () => assert.deepEqual(errors, []));
} finally {
  await browser.close();
  writeFileSync(`${output}/${process.argv.includes('--soak') ? 'soak' : process.argv.includes('--full') ? 'playtest' : 'lifecycle'}-results.json`, JSON.stringify({ date: new Date().toISOString(), results, sessions, checkpoints, errors, cancelledRequests }, null, 2) + '\n');
}
if (results.some(result => !result.passed)) process.exitCode = 1;
