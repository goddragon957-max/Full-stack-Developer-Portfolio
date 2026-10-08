import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { createHash } from 'node:crypto';
import ts from 'typescript';

// Execute the real TypeScript dependency graph without emitting files or using saves.
const root = fileURLToPath(new URL('../', import.meta.url));
const modules = new Map();
let sideEffects = 0;
function forbiddenSideEffect() {
  sideEffects += 1;
  throw new Error('The homestead domain must not access storage or schedule work');
}
const browser = {};
for (const name of ['localStorage', 'sessionStorage']) {
  Object.defineProperty(browser, name, { get: forbiddenSideEffect });
}
function loadModule(filename) {
  if (modules.has(filename)) return modules.get(filename).exports;
  if (extname(filename) === '.json') return JSON.parse(readFileSync(filename, 'utf8'));
  const source = readFileSync(filename, 'utf8');
  const compiled = ts.transpileModule(source, {
    fileName: filename,
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  }).outputText;
  const module = { exports: {} };
  modules.set(filename, module);
  const require = (specifier) => {
    assert(specifier.startsWith('.'), `Unexpected domain dependency: ${specifier}`);
    const target = resolve(dirname(filename), specifier);
    return loadModule(extname(target) ? target : `${target}.ts`);
  };
  new Function('require', 'module', 'exports', 'window', 'localStorage', 'sessionStorage', 'setTimeout', 'setInterval', compiled)(
    require, module, module.exports, browser,
    forbiddenSideEffect, forbiddenSideEffect, forbiddenSideEffect, forbiddenSideEffect,
  );
  return module.exports;
}

const homestead = loadModule(resolve(root, 'src/game/homesteadPilot.ts'));
const interiors = loadModule(resolve(root, 'src/game/interiorWorld.ts'));
const { canStandInHomestead, createHomesteadPlayer, moveInHomestead, getHomesteadInteraction } = homestead;
const playerAt = (x, y, facing = 'up') => ({ x, y, facing, walking: false });
const directions = ['up', 'down', 'left', 'right'];

test('background and occlusion assets match their reproducible manifest', () => {
  const manifest = JSON.parse(readFileSync(resolve(root, 'public/assets/homestead-scene-v1/manifest.json'), 'utf8'));
  const hash = asset => createHash('sha256').update(readFileSync(resolve(root, `public${asset}`))).digest('hex');
  assert.equal(hash(manifest.background), manifest.sourceSha256);
  assert.equal(hash(manifest.tree.asset), manifest.tree.sha256);
  assert.deepEqual(manifest.worldSize, homestead.HOMESTEAD_SIZE);
});

test('scene dimensions and fresh players preserve the requested spawn', () => {
  assert.deepEqual(homestead.HOMESTEAD_SIZE, { width: 960, height: 640 });
  assert.deepEqual(homestead.HOMESTEAD_SPAWN, { x: 16, y: 15, facing: 'up' });
  const first = createHomesteadPlayer();
  assert.deepEqual(first, playerAt(16, 15));
  first.x = 0;
  assert.deepEqual(createHomesteadPlayer(), playerAt(16, 15));
  assert(canStandInHomestead(16, 15));
});

test('yard blocks the house, garden, mailbox post, trunk and scene exterior', () => {
  for (const [x, y, label] of [
    [16, 5, 'house'], [6, 12, 'garden'], [13, 7, 'mailbox post'],
    [22, 5, 'barrel top'], [22, 6, 'barrel body'],
    [25, 16, 'trunk center'], [26, 16, 'trunk side'], [25, 17, 'trunk front'],
    [0, 0, 'background'], [-1, 15, 'left exterior'], [30, 15, 'right exterior'],
    [16, -1, 'top exterior'], [16, 20, 'bottom exterior'],
  ]) assert.equal(canStandInHomestead(x, y), false, label);
});

test('both locations reject non-integer and non-finite cells and invalid interactions', () => {
  for (const location of ['yard', 'interior']) {
    for (const bad of [NaN, Infinity, -Infinity, 0.5, 11.5]) {
      assert.equal(canStandInHomestead(bad, 13, location), false);
      assert.equal(canStandInHomestead(11, bad, location), false);
      assert.equal(getHomesteadInteraction(playerAt(bad, 13), location), null);
      assert.equal(getHomesteadInteraction(playerAt(11, bad), location), null);
    }
  }
});

test('each step is pure, cardinal, and updates facing even when blocked', () => {
  const original = Object.freeze(createHomesteadPlayer());
  const deltas = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  for (const direction of directions) {
    const moved = moveInHomestead(original, direction, 'yard');
    const [dx, dy] = deltas[direction];
    assert.deepEqual(moved, { x: original.x + dx, y: original.y + dy, facing: direction, walking: true });
    assert.notEqual(moved, original);
  }
  const atDoor = Object.freeze({ ...playerAt(16, 8, 'down'), walking: true });
  assert.deepEqual(moveInHomestead(atDoor, 'up', 'yard'), playerAt(16, 8));
  assert.deepEqual(atDoor, { x: 16, y: 8, facing: 'down', walking: true });
});

test('nearby yard interactions use a single world-cell radius', () => {
  assert.equal(getHomesteadInteraction(playerAt(16, 8), 'yard'), 'door');
  assert.equal(getHomesteadInteraction(playerAt(13, 9), 'yard'), 'mailbox');
  assert.equal(getHomesteadInteraction(createHomesteadPlayer(), 'yard'), null);
  assert.equal(getHomesteadInteraction(playerAt(16, 10), 'yard'), null);
  assert.equal(getHomesteadInteraction(playerAt(13, 10), 'yard'), null);
  assert.equal(getHomesteadInteraction(playerAt(13, 7), 'yard'), null);
  // Facing up is the natural approach, but turning in place must not hide a nearby prompt.
  assert.equal(getHomesteadInteraction(playerAt(16, 8, 'down'), 'yard'), 'door');
});

function reachableFrom(start, location) {
  const queue = [start];
  const visited = new Set([`${start.x},${start.y}`]);
  for (let i = 0; i < queue.length; i += 1) {
    for (const direction of directions) {
      const next = moveInHomestead(queue[i], direction, location);
      const key = `${next.x},${next.y}`;
      if (!next.walking || visited.has(key)) continue;
      assert(canStandInHomestead(next.x, next.y, location));
      visited.add(key);
      queue.push(next);
    }
  }
  return visited;
}

test('spawn connects to the door, mailbox and ground behind, beside and in front of the tree', () => {
  const reachable = reachableFrom(createHomesteadPlayer(), 'yard');
  for (const [x, y, label] of [
    [16, 8, 'door'], [13, 9, 'mailbox'], [25, 14, 'behind tree'],
    [23, 16, 'left of tree'], [27, 16, 'right of tree'], [24, 17, 'front-left of tree'],
  ]) assert(reachable.has(`${x},${y}`), `Unreachable ${label} at ${x},${y}`);
  for (let y = 0; y < 20; y += 1) {
    for (let x = 0; x < 30; x += 1) {
      if (canStandInHomestead(x, y)) assert(reachable.has(`${x},${y}`), `Disconnected yard cell ${x},${y}`);
    }
  }
});

test('farmhouse entry, collisions and exit approach come from the existing interior', () => {
  const info = interiors.INTERIOR_INFO.farmhouse;
  const exit = info.interactions.find((item) => item.id === 'exitDoor');
  assert.deepEqual(homestead.HOMESTEAD_INTERIOR_ENTRY, info.entry);
  assert.deepEqual(homestead.HOMESTEAD_INTERIOR_EXIT, exit);
  assert.notEqual(homestead.HOMESTEAD_INTERIOR_ENTRY, info.entry);
  assert.notEqual(homestead.HOMESTEAD_INTERIOR_EXIT, exit);
  for (let y = -1; y <= interiors.INTERIOR_WORLD_HEIGHT; y += 1) {
    for (let x = -1; x <= interiors.INTERIOR_WORLD_WIDTH; x += 1) {
      const expected = x >= 0 && y >= 0 && x < 24 && y < 16 && !interiors.isInteriorBlocked('farmhouse', x, y);
      assert.equal(canStandInHomestead(x, y, 'interior'), expected, `Interior cell ${x},${y}`);
    }
  }
  const entry = { ...homestead.HOMESTEAD_INTERIOR_ENTRY, walking: false };
  assert.equal(getHomesteadInteraction(entry, 'interior'), 'exit');
  assert.equal(getHomesteadInteraction(playerAt(11, 12, 'down'), 'interior'), 'exit');
  assert.equal(getHomesteadInteraction(playerAt(11, 11, 'down'), 'interior'), null);
  assert.equal(getHomesteadInteraction(playerAt(3, 3), 'interior'), null);
  assert(reachableFrom(entry, 'interior').has(`${exit.x},${exit.y}`));
  assert.deepEqual(moveInHomestead(playerAt(2, 8), 'left', 'interior'), playerAt(2, 8, 'left'));
});

test('module loading and gameplay never access storage or create timers', () => {
  assert.equal(sideEffects, 0);
});
