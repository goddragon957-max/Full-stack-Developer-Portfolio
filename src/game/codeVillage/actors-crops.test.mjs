import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import ts from 'typescript';

// Match the repository's in-memory TS harness; no generated assets or build files.
function moduleUrl(source, fileName) {
  const compiled = ts.transpileModule(source, {
    fileName,
    compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  return `data:text/javascript;base64,${Buffer.from(compiled).toString('base64')}`;
}
const artUrl = moduleUrl(readFileSync(new URL('./art.ts', import.meta.url), 'utf8'), 'art.ts');
async function load(name) {
  const source = readFileSync(new URL(`./${name}.ts`, import.meta.url), 'utf8')
    .replaceAll("'./art'", JSON.stringify(artUrl));
  return import(moduleUrl(source, `${name}.ts`));
}
const { P } = await import(artUrl);
const { createActorArt, createAnimalArt } = await load('actors');
const { createCropArt, createEffectArt } = await load('crops');
const { getVillageSoilAsset, createVillageSoilArt } = await load('soil');
const palette = new Set(Object.values(P));
const directions = ['up', 'down', 'left', 'right'];
const residents = ['player', 'hana', 'lumi', 'jun', 'sera', 'doyun'];
const stages = ['planted', 'watered', 'growing-1', 'growing-2', 'ready'];
const crops = ['potato', 'strawberry', 'carrot', 'tomato', 'corn', 'pumpkin'];

test('farm beds join at active neighbors and taper into grass only on their outer banks', () => {
  const west = { x: 22, y: 11, stage: 'untilled' };
  const east = { x: 23, y: 11, stage: 'watered' };
  const south = { x: 22, y: 12, stage: 'ready' };
  const plots = [west, east, south];
  assert.equal(getVillageSoilAsset(plots, west), 'code-village:soil:untilled:6:22:11');
  assert.equal(getVillageSoilAsset(plots, east), 'code-village:soil:watered:8:23:11');
  assert.equal(getVillageSoilAsset(plots, south), 'code-village:soil:tilled:1:22:12');

  const joined = createVillageSoilArt('untilled', 6, 22, 11);
  const alpha = (x, y) => joined.rects.find(rect => rect[0] === x && rect[1] === y)?.[5] ?? 0;
  for (let i = 5; i <= 10; i++) {
    assert.equal(alpha(15, i), 1);
    assert.equal(alpha(i, 15), 1);
    assert(alpha(0, i) < 1 && alpha(i, 0) < 1);
  }
  const worked = createVillageSoilArt('tilled', 6, 22, 11);
  assert.notDeepEqual(raster(joined), raster(worked), 'Hoeing opens visible furrows');
  assert.notDeepEqual(raster(worked), raster(createVillageSoilArt('watered', 6, 22, 11)), 'Watering darkens the ground');
});

function raster(art) {
  const pixels = Array(art.width * art.height).fill(null);
  for (const [x, y, width, height, color] of art.rects) {
    for (let row = y; row < y + height; row++) {
      for (let col = x; col < x + width; col++) pixels[row * art.width + col] = color;
    }
  }
  return pixels;
}
function silhouette(art) {
  return raster(art).map((pixel) => pixel === null ? '.' : '#').join('');
}
function check(art, width, height) {
  assert.deepEqual([art.width, art.height], [width, height]);
  assert(art.rects.length > 0);
  for (const [x, y, w, h, color, alpha] of art.rects) {
    assert([x, y, w, h].every(Number.isInteger), 'Native pixels must stay integer aligned');
    assert(x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= width && y + h <= height);
    assert(palette.has(color), 'Only shared palette colors are allowed');
    assert.equal(alpha, 1, 'Sprites must use binary transparency');
  }
  const pixels = raster(art);
  for (const index of [0, width - 1, width * (height - 1), width * height - 1]) {
    assert.equal(pixels[index], null, 'Sprite corners must stay transparent');
  }
}
function sole(art) {
  return raster(art).slice(30 * art.width, 31 * art.width);
}

test('all residents have four distinct silhouettes and a separate, stable idle in every direction', () => {
  for (const kind of residents) for (const direction of directions) {
    const frames = [0, 1, 2, 3, 'idle'].map((frame) => createActorArt(kind, direction, frame));
    frames.forEach((art) => check(art, 24, 32));
    assert.equal(new Set(frames.map(silhouette)).size, 5, `${kind}/${direction}: real contact/passing/idle poses`);
    const head = raster(frames[4]).slice(0, 24 * 15);
    for (const art of frames) {
      assert.deepEqual(raster(art).slice(0, 24 * 15), head, 'Head/hat must not morph or bob');
      assert(raster(art).slice(24*24,31*24).some(pixel=>pixel!==null), 'Boots remain in the leg/ground region');
      assert(raster(art).slice(31 * 24).every((pixel) => pixel === null), 'Foot baseline stays above last row');
    }
    for (const [contact, passing] of [[0, 1], [2, 3]]) {
      const x=direction==='right'?(contact===0?16:15):direction==='left'?(contact===0?7:8):contact===0?8:14;
      const y=direction==='up'?26:30;
      const dx=direction==='right'?4:direction==='left'?-4:0;
      const dy=direction==='down'?4:direction==='up'?-4:0;
      const a=raster(frames[contact])[y*24+x];
      const b=raster(frames[passing])[(y-dy)*24+x-dx];
      assert(a!==null && a===b, 'Stance foot must counter eight world pixels of body travel, not slide along with it');
    }
  }
});

test('resident identity and facing remain readable with a deterministic frame cycle', () => {
  for(const direction of directions) {
    const poses=Array.from({length:16},(_,i)=>createActorArt('player',direction,i/4));
    assert(new Set(poses.map(a=>JSON.stringify(raster(a)))).size>=12,'Subposes should interpolate the gait rather than duplicate four images');
  }
  assert.equal(new Set(residents.map((kind) => JSON.stringify(raster(createActorArt(kind, 'down', 'idle'))))).size, 6);
  for (const kind of residents) {
    assert.equal(new Set(directions.map((dir) => JSON.stringify(raster(createActorArt(kind, dir, 'idle'))))).size, 4);
    for (const dir of directions) {
      assert.deepEqual(createActorArt(kind, dir, 5), createActorArt(kind, dir, 1));
      assert.deepEqual(createActorArt(kind, dir, -1), createActorArt(kind, dir, 3));
      assert.deepEqual(createActorArt(kind, dir, Number.NaN), createActorArt(kind, dir, 'idle'));
    }
  }
});

test('farming and fishing actions fit 32x32 with planted feet and distinct visible tools', () => {
  const actions = ['hoe', 'water', 'pickaxe', 'fish-cast', 'fish-reel'];
  for (const kind of residents) for (const dir of directions) {
    const tools = actions.map((action) => createActorArt(kind, dir, 2, action));
    assert.equal(new Set(tools.map((art) => JSON.stringify(raster(art)))).size, actions.length);
    for (const action of actions) for (const frame of [0, 1, 2, 3, 'idle']) {
      const art = createActorArt(kind, dir, frame, action);
      check(art, 32, 32);
      assert(sole(art).some((pixel) => pixel !== null));
      assert.deepEqual(art, createActorArt(kind, dir, frame, action));
    }
  }
});

test('six crops have five visible stages, transparent ground, and distinct ripe silhouettes', () => {
  const ripe = [];
  for (const crop of crops) {
    const frames = stages.map((stage) => createCropArt(crop, stage));
    for (let index = 0; index < stages.length; index++) {
      const art = frames[index];
      check(art, 16, 24);
      assert.deepEqual(art, createCropArt(crop, stages[index]));
      assert(raster(art).slice(23 * 16).every((pixel) => pixel === null), `${crop}/${stages[index]}: keep the row beneath the root baseline transparent`);
      for (let y = 0; y < 24; y++) {
        assert(raster(art).slice(y * 16, (y + 1) * 16).some((pixel) => pixel === null), 'Plants never fill a soil tile');
      }
    }
    assert.equal(new Set(frames.map((art) => JSON.stringify(raster(art)))).size, stages.length, crop);
    assert(raster(frames[4]).filter((pixel) => pixel !== null).length > raster(frames[0]).filter((pixel) => pixel !== null).length);
    ripe.push(silhouette(frames[4]));
  }
  assert.equal(new Set(ripe).size, crops.length, 'Each mature crop has its own plant silhouette');
});

test('ranch species have alternate walking legs and readable idle, happy, sleeping and product states', () => {
  for (const [species, w, h] of [['chicken', 16, 16], ['cow', 32, 24]]) {
    const walk = [0, 1].map((frame) => createAnimalArt(species, 'walk', frame));
    assert.notEqual(silhouette(walk[0]), silhouette(walk[1]));
    const states = ['idle', 'happy', 'sleeping', 'product-ready'];
    const arts = states.map((state) => createAnimalArt(species, state));
    assert.equal(new Set(arts.map((art) => JSON.stringify(raster(art)))).size, states.length);
    for (const state of [...states, 'walk', 'walk0', 'walk1']) for (const frame of [0, 1, 2]) {
      const art = createAnimalArt(species, state, frame);
      check(art, w, h);
      assert.deepEqual(art, createAnimalArt(species, state, frame));
    }
    assert.deepEqual(createAnimalArt(species, 'walk0'), walk[0]);
    assert.deepEqual(createAnimalArt(species, 'walk1'), walk[1]);
  }
});

test('effects are small, deterministic, bounded, and visibly animate', () => {
  for (const kind of ['water', 'ripple', 'heart', 'note', 'harvest', 'till', 'plant', 'sparkle', 'dust', 'sleep', 'splash']) {
    const frames = [0, 1, 2, 3].map((frame) => createEffectArt(kind, frame));
    for (let i = 0; i < frames.length; i++) {
      const art = frames[i];
      assert([16, 24].includes(art.height));
      check(art, 16, art.height);
      assert.deepEqual(art, createEffectArt(kind, i));
    }
    assert(new Set(frames.map((art) => JSON.stringify(raster(art)))).size > 1, kind);
  }
});

test('unknown art ids and empty field stages are safe; caller mutation cannot corrupt later art', () => {
  assert.deepEqual(createActorArt('missing', 'down', 'idle'), createActorArt('player', 'down', 'idle'));
  assert.deepEqual(createActorArt('player', 'down', 'idle', 'unknown'), createActorArt('player', 'down', 'idle'));
  for (const stage of ['untilled', 'tilled', 'unknown']) assert.equal(createCropArt('potato', stage).rects.length, 0);
  assert.equal(createCropArt('unknown', 'ready').rects.length, 0);
  assert.equal(createAnimalArt('unknown', 'idle').rects.length, 0);
  assert.equal(createEffectArt('unknown').rects.length, 0);
  const original = createActorArt('player', 'down', 0);
  createActorArt('player', 'down', 0).rects.length = 0;
  assert.deepEqual(createActorArt('player', 'down', 0), original);
});
