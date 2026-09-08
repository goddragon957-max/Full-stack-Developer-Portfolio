import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import ts from 'typescript';

// Execute the real domain modules with a fresh origin and module cache per mode.
function loadGame(url) {
  const cache = new Map();
  const saved = new Map();
  const window = url ? {
    location: new URL(url),
    localStorage: {
      getItem: (key) => saved.get(key) ?? null,
      setItem: (key, value) => saved.set(key, value),
    },
  } : undefined;
  function load(path) {
    const file = resolve(path);
    if (cache.has(file)) return cache.get(file).exports;
    const module = { exports: {} };
    cache.set(file, module);
    if (file.endsWith('.json')) module.exports = JSON.parse(readFileSync(file, 'utf8'));
    else {
      const compiled = ts.transpileModule(readFileSync(file, 'utf8'), {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
        fileName: file,
      }).outputText;
      new Function('module', 'exports', 'require', 'window', 'URLSearchParams', compiled)(
        module, module.exports,
        (name) => load(resolve(dirname(file), /\.json$/.test(name) ? name : `${name}.ts`)),
        window, URLSearchParams,
      );
    }
    return module.exports;
  }
  return {
    world: load('src/game/openWorld.ts'),
    terrain: load('src/game/worldTerrain.ts'),
    minimap: load('src/game/minimap.ts'),
    expansion: load('src/game/villageExpansion.ts'),
    layout: load('src/game/villageLayout.ts'),
    seasons: load('src/game/seasonSystem.ts'),
    phaser: load('src/game/phaser/worldRegions.ts'),
    interiors: load('src/game/interiorWorld.ts'),
    saved,
  };
}

const original = loadGame('http://127.0.0.1:4193/');
const expanded = loadGame('http://127.0.0.1:4194/?village=expanded');
const farm = 'farm-village';

test('only the loopback 4194 preview flag expands Farm Village', () => {
  assert.equal(expanded.expansion.EXPANDED_VILLAGE_ENABLED, true);
  for (const region of expanded.world.REGION_IDS) {
    const expected = region === farm ? { width: 64, height: 44 } : { width: 32, height: 22 };
    assert.deepEqual(expanded.world.getRegionWorldSize(region), expected);
    const rendered = expanded.phaser.getPhaserWorldRegion(region, 'spring');
    assert.equal(rendered.worldWidth, expected.width * expanded.phaser.PHASER_TILE_SIZE);
    assert.equal(rendered.worldHeight, expected.height * expanded.phaser.PHASER_TILE_SIZE);
  }
  for (const url of [undefined, 'http://127.0.0.1:4193/?village=expanded', 'http://localhost:4194/', 'https://example.com:4194/?village=expanded']) {
    const game = loadGame(url);
    assert.equal(game.expansion.EXPANDED_VILLAGE_ENABLED, false, String(url));
    for (const region of game.world.REGION_IDS) {
      assert.deepEqual(game.world.getRegionWorldSize(region), { width: 32, height: 22 });
    }
    assert.deepEqual(game.world.REGION_EXITS, original.world.REGION_EXITS);
    assert.deepEqual(game.world.createInitialOpenWorldState(), original.world.createInitialOpenWorldState());
  }
  assert.equal(loadGame('http://localhost:4194/?village=expanded').expansion.EXPANDED_VILLAGE_ENABLED, true);
  assert.deepEqual(expanded.interiors.INTERIOR_INFO, original.interiors.INTERIOR_INFO);
  assert.equal(expanded.interiors.INTERIOR_WORLD_WIDTH, original.interiors.INTERIOR_WORLD_WIDTH);
  assert.equal(expanded.interiors.INTERIOR_WORLD_HEIGHT, original.interiors.INTERIOR_WORLD_HEIGHT);
});

test('the graph and two land exits per region retain their directions and destinations', () => {
  assert.deepEqual(expanded.world.WORLD_GRAPH, original.world.WORLD_GRAPH);
  assert.deepEqual(expanded.world.WORLD_MAP_REGION_ORDER, original.world.WORLD_MAP_REGION_ORDER);
  assert.equal(expanded.world.REGION_EXITS.length, original.world.REGION_EXITS.length);
  for (const region of expanded.world.LAND_REGION_IDS) {
    assert.equal(expanded.world.REGION_EXITS.filter((exit) => exit.from === region).length, 2);
  }
  for (const exit of expanded.world.REGION_EXITS) {
    const before = original.world.REGION_EXITS.find((candidate) => candidate.id === exit.id);
    for (const key of ['id', 'from', 'to', 'edge']) assert.equal(exit[key], before[key]);
    if (exit.from !== farm) assert.deepEqual(exit.cells, before.cells);
    if (exit.to !== farm) assert.deepEqual(exit.arrival, before.arrival);
  }
  const north = expanded.world.REGION_EXITS.find((exit) => exit.id === 'village-north');
  const west = expanded.world.REGION_EXITS.find((exit) => exit.id === 'village-west');
  assert(north.cells.some(({ x, y }) => x === 33 && y === 0));
  assert(west.cells.some(({ x, y }) => x === 0 && y === 22));
  assert.equal(expanded.world.getRegionExit(farm, { x: 33, y: 41 }, 'down'), null);
  assert.equal(expanded.world.getRegionExit(farm, { x: 61, y: 22 }, 'right'), null);
});

function reachableCells(world, region, start) {
  const { width, height } = world.getRegionWorldSize(region);
  const queue = [start];
  const visited = new Set([`${start.x}:${start.y}`]);
  for (let index = 0; index < queue.length; index += 1) {
    const point = queue[index];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = point.x + dx, y = point.y + dy, key = `${x}:${y}`;
      if (x < 0 || y < 0 || x >= width || y >= height || visited.has(key) || world.isRegionBlocked(region, x, y)) continue;
      visited.add(key);
      queue.push({ x, y });
    }
  }
  return visited;
}

test('expanded exits can be reached from the new start and round trips align safely', () => {
  const { world } = expanded;
  const initial = world.createInitialOpenWorldState();
  assert.deepEqual(initial.positions[farm], { x: 10, y: 11, facing: 'down' });
  assert(!world.isRegionBlocked(farm, 10, 11));
  const reachable = reachableCells(world, farm, initial.positions[farm]);
  for (const [id, approach, direction, arrival] of [
    ['village-north', { x: 33, y: 2 }, 'up', { x: 33, y: 2, facing: 'down' }],
    ['village-west', { x: 2, y: 22 }, 'left', { x: 2, y: 22, facing: 'right' }],
  ]) {
    assert(reachable.has(`${approach.x}:${approach.y}`), `${id} approach is reachable`);
    const exit = world.getRegionExit(farm, approach, direction);
    assert.equal(exit?.id, id, `${id} triggers before the blocked border`);
    assert.equal(world.getRegionExit(farm, { x: approach.x + 1, y: approach.y + 1 }, direction), null);
    const away = world.enterRegion(initial, exit).state;
    const returningExit = world.REGION_EXITS.find((candidate) => candidate.from === exit.to && candidate.to === farm);
    assert.deepEqual(returningExit.arrival, arrival);
    const returned = world.enterRegion(away, returningExit).state;
    assert.deepEqual(returned.positions[farm], arrival);
    assert.equal(returned.transitionCount, 2);
    assert(reachable.has(`${arrival.x}:${arrival.y}`));
  }
});

test('expanded water and collision replace legacy terrain while other regions remain identical', () => {
  const { world, terrain, expansion, layout } = expanded;
  assert(original.terrain.isWorldWaterCell(farm, 15, 15));
  assert(!terrain.isWorldWaterCell(farm, 15, 15));
  assert(!world.isRegionBlocked(farm, 15, 15));
  assert(!terrain.isTerrainMaskBlocked(farm, 10, 20), 'the old 22-row border is gone');
  assert(world.isRegionBlocked(farm, 50, 33), 'the new pond is blocked');
  assert.deepEqual(world.REGION_COLLISION_RECTS[farm], layout.FARM_VILLAGE_BUILDING_RECTS);
  const water = new Set(terrain.getWorldWaterCells(farm).map(({ x, y }) => `${x}:${y}`));
  for (let y = 0; y < 44; y += 1) for (let x = 0; x < 64; x += 1) {
    assert.equal(water.has(`${x}:${y}`), expansion.isExpandedWater(x, y));
    assert.equal(terrain.isWorldWaterCell(farm, x, y), expansion.isExpandedWater(x, y));
    const building = layout.FARM_VILLAGE_BUILDING_RECTS.some((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
    assert.equal(world.isRegionBlocked(farm, x, y), expansion.isExpandedTerrainBlocked(x, y) || building, `collision ${x},${y}`);
  }
  for (const region of world.REGION_IDS.filter((id) => id !== farm)) {
    for (let y = 0; y < 22; y += 1) for (let x = 0; x < 32; x += 1) {
      assert.equal(world.isRegionBlocked(region, x, y), original.world.isRegionBlocked(region, x, y), `${region} ${x},${y}`);
    }
  }
  for (const [x, y] of [[-1, 20], [64, 20], [20, -1], [20, 44]]) assert(world.isRegionBlocked(farm, x, y));
});

test('all four expanded fields remain tillable while roads, buildings and water are excluded', () => {
  const { world } = expanded;
  for (const [left, top] of [[19, 29], [24, 29], [19, 34], [24, 34]]) {
    for (let y = top; y < top + 3; y += 1) for (let x = left; x < left + 4; x += 1) {
      assert(world.isFarmVillageTillableTerrain(x, y), `expanded field ${x},${y}`);
    }
  }
  assert(world.isFarmVillageTillableTerrain(30, 35), 'open grass outside the old field remains tillable');
  for (const [x, y] of [[33, 22], [10, 8], [50, 33], [1, 22], [19.5, 29]]) {
    assert(!world.isFarmVillageTillableTerrain(x, y), `non-tillable ${x},${y}`);
  }
});

test('regional save normalization, safe recovery and explored cells preserve expanded coordinates', () => {
  const { world } = expanded;
  const position = { x: 60, y: 40, facing: 'left' };
  let state = world.rememberRegionPosition(world.createInitialOpenWorldState(), position);
  assert.deepEqual(state.positions[farm], position);
  assert(state.exploredCells[farm].includes('60:40'));
  const roundTrip = world.normalizeOpenWorldState(JSON.parse(JSON.stringify(state)));
  assert.deepEqual(roundTrip.positions[farm], position);
  assert.deepEqual(roundTrip.exploredCells[farm], state.exploredCells[farm]);
  assert.deepEqual(world.getSafeRegionPosition(farm, { x: 999, y: 999, facing: 'up' }), { x: 61, y: 41, facing: 'up' });
  const recovery = world.getSafeRegionPosition(farm, { x: 50, y: 33, facing: 'down' });
  assert(recovery.x > 31 && recovery.y > 21 && !world.isRegionBlocked(farm, recovery.x, recovery.y));
  state.positions['mine-foothill'] = { x: 999, y: 999, facing: 'up' };
  state.exploredCells['mine-foothill'] = ['60:40'];
  state = world.normalizeOpenWorldState(state);
  assert(state.positions['mine-foothill'].x <= 29 && state.positions['mine-foothill'].y <= 19);
  assert(!state.exploredCells['mine-foothill'].includes('60:40'));
  assert.equal(world.OPEN_WORLD_STORAGE_KEY, original.world.OPEN_WORLD_STORAGE_KEY);
  assert.equal(world.OPEN_WORLD_SAVE_VERSION, original.world.OPEN_WORLD_SAVE_VERSION);
  assert.deepEqual(Object.keys(state), Object.keys(original.world.createInitialOpenWorldState()));
  world.persistOpenWorldState(state);
  assert.deepEqual(world.loadOpenWorldState(), state);
  assert.equal(original.saved.size, 0, 'preview writes stay in the preview origin');
});

test('expanded minimap bounds preserve numeric order, walking reveals and distant markers', () => {
  const { world, minimap } = expanded;
  const size = world.getRegionWorldSize(farm);
  const cells = minimap.normalizeExploredCellsByRegion({
    [farm]: ['40:10', '35:2', '2:30', '64:1', '1:44'],
  }, { regionIds: [farm], ...size });
  assert.deepEqual(cells[farm], ['35:2', '40:10', '2:30'], 'expanded cells sort numerically by row then column');
  assert.deepEqual(minimap.parseMinimapCellId('60:40', size.width, size.height), { x: 60, y: 40 });
  const corner = minimap.revealExploredCellsByRegion(cells, farm, { x: 63, y: 43 }, { ...size, radius: 1 });
  for (const id of ['63:43', '62:43', '63:42']) assert(corner[farm].includes(id));
  assert(!corner[farm].includes('64:43') && !corner[farm].includes('63:44'));
  let state = world.createInitialOpenWorldState();
  for (let x = 30; x <= 60; x += 1) state = world.rememberRegionPosition(state, { x, y: 22, facing: 'right' });
  for (let x = 30; x <= 60; x += 1) assert(minimap.isMinimapCellExplored(state.exploredCells[farm], { x, y: 22 }));
  state = world.normalizeOpenWorldState(JSON.parse(JSON.stringify(state)));
  const markers = minimap.getVisibleMinimapMarkers([
    { id: 'east-resource', kind: 'resource', x: 60, y: 22 },
    { id: 'unknown-resource', kind: 'resource', x: 60, y: 40 },
    { id: 'north-exit', kind: 'exit', x: 33, y: 0 },
  ], state.exploredCells[farm]);
  assert.deepEqual(markers.map((marker) => marker.id), ['east-resource', 'north-exit']);
});

test('expanded fast travel reaches the plaza and seasons use the new spring map only in Farm Village', () => {
  const { world, seasons, phaser, expansion } = expanded;
  assert.deepEqual(world.FAST_TRAVEL_POSTS[farm], { x: 37, y: 25 });
  const state = world.fastTravelTo(world.createInitialOpenWorldState(), farm);
  assert.deepEqual(state.positions[farm], { x: 36, y: 25, facing: 'right' });
  assert(world.isNearFastTravelPost(farm, state.positions[farm]));
  assert(!world.isRegionBlocked(farm, 36, 25));
  assert(state.exploredCells[farm].includes('36:25'));
  for (const region of world.REGION_IDS) for (const season of seasons.SEASONS) {
    const expected = region === farm ? expansion.EXPANDED_VILLAGE_MAP : original.seasons.getSeasonalMapAsset(region, season);
    assert.equal(seasons.getSeasonalMapAsset(region, season), expected);
    assert.equal(phaser.getPhaserWorldRegion(region, season).mapAsset, expected);
  }
  assert.equal(world.REGION_INFO[farm].mapAsset, expansion.EXPANDED_VILLAGE_MAP);
});
