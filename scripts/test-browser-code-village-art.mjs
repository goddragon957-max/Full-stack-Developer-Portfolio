import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { getPhaserScene } from './browser-phaser-scene.mjs';

const { chromium } = await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE_PATH).href);
const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL ?? 'msedge', headless: true });
const base = process.env.MOSSBELL_TEST_URL ?? 'http://127.0.0.1:4193/';
const out = process.env.MOSSBELL_TEST_OUTPUT ?? '.omx/state/code-village/comparison';
mkdirSync(out, { recursive: true });
const errors = [], reports = [];
const groundPath = '/assets/seasons-v1/maps/farm-village-spring.png';
const worldWidth = 1024, worldHeight = 704;
const cases = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'in-app', width: 830, height: 885 },
  { name: 'code', query: '?village=code', width: 1440, height: 900 },
  { name: 'dom', query: '?renderer=dom', width: 1440, height: 900 },
  { name: 'dom-code', query: '?renderer=dom&village=code', width: 1440, height: 900 },
  { name: 'mobile', width: 844, height: 390, touch: true },
  { name: 'portrait', width: 390, height: 844, touch: true },
  { name: 'dom-mobile', query: '?renderer=dom', width: 844, height: 390, touch: true },
];

function assertIllustratedSprites(assets, landmarks) {
  const original = '/assets/art-remaster-v2/runtime/';
  assert.equal(landmarks.market, '/assets/market/empty-stall.png', 'The first request starts with an empty illustrated counter');
  for (const [id, kind] of Object.entries({
    farmhouse: 'farmhouse', workshop: 'shop', barn: 'barn', hanaCottage: 'hana-cottage', junCottage: 'jun-cottage',
  })) {
    assert.equal(landmarks[id], original + 'buildings/' + kind + '.png', 'Wrong illustrated building: ' + id);
  }
  for (const prop of [original + 'first-route/mailbox.png', original + 'first-route/quest-board.png',
    '/assets/village-landmarks/shipping-handcart.png', '/assets/art-remaster-v1/props/travel-sign.png',
    '/assets/story-v1/runtime/old-bell.png', '/assets/village-landmarks/garden-marker.png',
    '/assets/village-landmarks/seed-display.png']) {
    assert(assets.includes(prop), 'Missing illustrated prop: ' + prop);
  }
  for (const path of [original + 'player/', original + 'npcs/lumi/', original + 'npcs/jun/',
    '/assets/art-remaster-v1/animals/chicken/', '/assets/art-remaster-v1/animals/cow/']) {
    assert(assets.some(asset => asset.startsWith(path)), 'Missing illustrated sprite: ' + path);
  }
  assert(assets.some(asset => asset.startsWith(original + 'npcs/hana/') || asset.startsWith('/assets/hana-walk-v1/')),
    'Hana uses her painted idle or walking frames');
  for (const fence of ['ranch-wood/crossbars.png', 'ranch-wood/post.png', 'ranch-wood/rail.png',
    'pixellab/ranch-fences-v1/ranch-gate.png']) {
    assert(assets.some(asset => asset.endsWith('/' + fence)), 'Missing ranch artwork: ' + fence);
  }
  assert(!assets.some(asset => asset.startsWith('code-village:building:')), 'The illustrated village must load original building art');
}

async function inspectPhaser(scene, isCode) {
  const state = await scene.evaluate(async (world, referencePath) => {
    const images = world.children.getChildren().filter(object => object.type === 'Image');
    const house = world.children.getByName('entity-farmhouse');
    const floor = world.children.getByName('outdoor-world-map');
    const source = floor.texture.getSourceImage();
    const reference = new Image();
    reference.src = referencePath;
    await reference.decode();
    const sample = new OffscreenCanvas(reference.naturalWidth, reference.naturalHeight).getContext('2d', { willReadFrequently: true });
    const pixels = image => {
      sample.drawImage(image, 0, 0);
      return sample.getImageData(0, 0, reference.naturalWidth, reference.naturalHeight).data;
    };
    const actual = pixels(source);
    const original = pixels(reference);
    return {
      keys: images.filter(object => object !== floor).map(object => object.texture.key),
      landmarks: Object.fromEntries(images.filter(object => object.name.startsWith('entity-'))
        .map(object => [object.name.slice(7), object.texture.key.replace(/^mossbell:/, '')])),
      map: floor.texture.key,
      originalGround: actual.every((channel, index) => channel === original[index]),
      terrainSize: [source.naturalWidth, source.naturalHeight],
      floor: [floor.x, floor.y, floor.displayWidth, floor.displayHeight],
      house: house && { x: house.x, y: house.y, width: house.displayWidth, height: house.displayHeight },
    };
  }, groundPath);
  assert.equal(state.map, 'mossbell:' + groundPath);
  assert(state.originalGround, 'The Phaser ground pixels must match the original seasonal painting');
  assert.deepEqual(state.terrainSize, [512, 352]);
  assert.deepEqual(state.floor, [0, 0, worldWidth, worldHeight]);
  assert(state.keys.length > 15);
  const assets = state.keys.map(key => key.replace(/^mossbell:/, ''));
  if (isCode) {
    assert(assets.every(key => key.startsWith('code-village:')), 'The code preview exclusively uses generated foreground sprites');
    const required = [
      ...['farmhouse', 'shop', 'barn', 'hana-cottage', 'jun-cottage', 'market-stall'].map(kind => 'building:' + kind),
      ...['mailbox', 'board', 'shipping-box', 'old-bell', 'travel-sign', 'fence-joint-10', 'fence-joint-5', 'ranch-gate'].map(kind => 'prop:' + kind),
    ];
    for (const kind of required) assert(assets.some(key => key.startsWith('code-village:' + kind)), 'Missing ' + kind);
  } else {
    assertIllustratedSprites(assets, state.landmarks);
  }
  return { house: state.house, images: state.keys.length, map: groundPath };
}

async function inspectDom(page, isCode) {
  const world = page.locator('[data-map-renderer=orthographic]');
  await world.waitFor();
  const floor = world.locator('.world-map-image');
  const ground = await floor.evaluate(async image => {
    await image.decode();
    return { path: new URL(image.currentSrc).pathname, size: [image.naturalWidth, image.naturalHeight] };
  });
  assert.equal(ground.path, groundPath);
  assert.deepEqual(ground.size, [512, 352]);
  const entries = await world.locator('img:not(.world-map-image)').evaluateAll(async images => {
    await Promise.all(images.map(image => image.decode()));
    return images.map(image => {
      if (!image.naturalWidth) throw new Error('A village foreground sprite failed to decode');
      const source = image.currentSrc.startsWith('data:image/png;') ? 'drawing' : new URL(image.currentSrc).pathname;
      return [image.dataset.entityId, source];
    });
  });
  const assets = entries.map(entry => entry[1]);
  assert(assets.length > 15);
  if (isCode) assert(assets.every(asset => asset === 'drawing'), 'DOM code preview uses its pixel drawing cache');
  else assertIllustratedSprites(assets, Object.fromEntries(entries.filter(entry => entry[0])));
  const house = await world.locator('[data-entity-id=farmhouse]').evaluate(element => {
    const house = element.getBoundingClientRect();
    const ground = element.closest('[data-map-renderer]').querySelector('.world-map-image').getBoundingClientRect();
    const scale = ground.width / 1024;
    return { x: Math.round((house.left - ground.left) / scale), y: Math.round((house.top - ground.top) / scale),
      width: Math.round(house.width / scale), height: Math.round(house.height / scale) };
  });
  return { images: assets.length, house, map: ground.path };
}

// Measure the corners after the actual Phaser transform (or CSS transform in DOM).
// A correct zoom alone can still crop a map if the camera scrolls to its wrong edge.
async function getMapEdges(page, scene) {
  if (!scene) return page.locator('[data-map-renderer=orthographic] .world-map-image').evaluate(image => {
    const rect = image.getBoundingClientRect();
    return [rect.left, rect.top, rect.right, rect.bottom];
  });
  return scene.evaluate(world => {
    const camera = world.cameras.main, canvas = world.game.canvas, rect = canvas.getBoundingClientRect();
    const topLeft = camera.getWorldPoint(camera.x, camera.y);
    const bottomRight = camera.getWorldPoint(camera.x + camera.width, camera.y + camera.height);
    const scaleX = rect.width / (bottomRight.x - topLeft.x);
    const scaleY = rect.height / (bottomRight.y - topLeft.y);
    return [rect.left - topLeft.x * scaleX, rect.top - topLeft.y * scaleY,
      rect.left + (1024 - topLeft.x) * scaleX, rect.top + (704 - topLeft.y) * scaleY];
  });
}

try {
  for (const { name, query = '', width, height, touch = false } of cases) {
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch });
    try {
      const page = await context.newPage();
      page.on('pageerror', error => errors.push(name + ': ' + error.message));
      page.on('console', message => { if (['error', 'warning'].includes(message.type())) errors.push(name + ': ' + message.text()); });
      await page.goto(new URL(query, base).href, { waitUntil: 'networkidle' });
      const intro = page.locator('.intro-screen');
      assert(await intro.isVisible());
      const background = await intro.evaluate(element => getComputedStyle(element).backgroundImage);
      const enter = page.getByRole('button', { name: 'NEW GAME', exact: true });
      if (touch) await enter.tap();
      else await enter.click();
      const renderer = query.includes('renderer=dom') ? 'dom' : 'phaser';
      const isCode = new URLSearchParams(query).get('village') === 'code';
      await page.locator(`[data-game-phase=playing][data-game-renderer=${renderer}][data-world-projection=orthographic][data-village-art=${isCode ? 'code' : 'illustrated'}]`).waitFor();
      if (renderer === 'phaser') await page.locator('[data-phaser-status=ready] canvas[data-phaser-projection=orthographic][data-phaser-camera-mode=fit-center]').waitFor();
      const root = page.locator('[data-ui-pass]');
      assert.deepEqual(await root.evaluate(element => [element.dataset.playerX, element.dataset.playerY]), ['2', '7']);
      const scene = renderer === 'phaser' ? await getPhaserScene(page) : null;
      const art = scene ? await inspectPhaser(scene, isCode) : await inspectDom(page, isCode);
      assert.deepEqual(art.house, { x: 64, y: 96, width: 128, height: 128 }, 'The farmhouse is registered to its original door and collision rectangle');
      const edges = await getMapEdges(page, scene);
      assert(edges[0] >= -1 && edges[1] >= -1 && edges[2] <= width + 1 && edges[3] <= height + 1,
        `${name} crops a map edge: ${JSON.stringify(edges)}`);
      assert(Math.abs((edges[2] - edges[0]) / (edges[3] - edges[1]) - worldWidth / worldHeight) < .001);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth), false);
      await page.screenshot({ path: `${out}/${name}.png` });
      if (name === 'desktop') {
        await page.getByRole('button', { name: /지도에서 목적지 보기/ }).click();
        const preview = page.locator('.mini-map-image');
        await preview.waitFor();
        const previewSource = await preview.evaluate(async image => {
          await image.decode();
          return new URL(image.currentSrc).pathname;
        });
        assert.equal(previewSource, groundPath);
        await page.getByRole('button', { name: 'Close menu' }).click();
      }
      const interact = () => touch ? page.locator('.touch-action').tap() : page.keyboard.press('e');
      await interact();
      await page.locator('[data-quest-stage=visit-seed-shop][data-dialogue-open=true]').waitFor();
      const pages = Number(await root.getAttribute('data-dialogue-page-count'));
      assert(pages > 0, 'The mailbox opens its quest letter');
      for (let current = 1; current <= pages; current++) {
        await page.locator(`[data-dialogue-open=true][data-dialogue-page="${current}"]`).waitFor();
        await interact();
      }
      await page.locator('[data-dialogue-open=false][data-dialogue-page="0"]').waitFor();
      if (touch) {
        const right = page.locator('.touch-directions [data-direction=right]');
        assert.equal((await right.textContent()).trim(), '→', 'Village controls follow the rectangular map axes');
        await right.tap();
      } else await page.keyboard.press('ArrowRight');
      await page.locator('[data-ui-pass]:not([data-player-x="2"])').waitFor();
      // A released tap must advance one tile even after Phaser drains this frame's keyboard events.
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      assert.deepEqual(await root.evaluate(element => [element.dataset.playerX, element.dataset.playerY]), ['3', '7'],
        name + ': one tap after the mailbox advances exactly one tile');
      const movedEdges = await getMapEdges(page, scene);
      assert(edges.every((edge, i) => Math.abs(edge - movedEdges[i]) <= 1), `${name} camera moved after a step`);
      reports.push({ name, renderer, viewport: [width, height], background, edges, ...art });
      console.log('PASS', name, renderer, `${width}×${height}, whole village visible during movement and mailbox interactable`);
    } finally {
      await context.close();
    }
  }
  const baseline = reports[0];
  for (const comparison of reports.slice(1)) {
    assert.equal(comparison.background, baseline.background, 'Intro artwork stays consistent');
    assert.deepEqual(comparison.house, baseline.house, 'World-space registration stays consistent across renderers and viewports');
    assert.equal(comparison.map, baseline.map, 'Phaser and DOM use the same seasonal ground');
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  writeFileSync(`${out}/results.json`, JSON.stringify({ date: new Date().toISOString(), reports, errors }, null, 2));
}
