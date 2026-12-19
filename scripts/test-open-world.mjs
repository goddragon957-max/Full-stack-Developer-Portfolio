import { existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import ts from 'typescript';
import { buildMask } from './build-terrain-masks.mjs';

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const layoutSource = readFileSync('src/game/villageLayout.ts', 'utf8')
  .replace(/^import \{[^\n]+\} from '\.\/villageExpansion';\r?\n/gm, 'const EXPANDED_VILLAGE_ENABLED = false;\n')
  .replace(/^import type .*;\r?\n/gm, '');
const compiledLayout = ts.transpileModule(layoutSource, {
  compilerOptions: {
    module: ts.ModuleKind.ES2022,
    target: ts.ScriptTarget.ES2022,
  },
  fileName: 'villageLayout.ts',
}).outputText;
const villageLayout = await import(`data:text/javascript;base64,${Buffer.from(compiledLayout).toString('base64')}`);

const compositionSource = readFileSync('src/game/worldComposition.ts', 'utf8');
const compiledComposition = ts.transpileModule(compositionSource, {
  compilerOptions: {
    module: ts.ModuleKind.ES2022,
    target: ts.ScriptTarget.ES2022,
  },
  fileName: 'worldComposition.ts',
}).outputText;
const worldComposition = await import(`data:text/javascript;base64,${Buffer.from(compiledComposition).toString('base64')}`);

const terrainSource = readFileSync('src/game/worldTerrain.ts', 'utf8')
  .replace(/^import \{[^\n]+\} from '\.\/villageExpansion';\r?\n/gm, 'const EXPANDED_VILLAGE_ENABLED = false;\n')
  .replace(/^import type .*;\r?\n/gm, '');
const compiledTerrain = ts.transpileModule(terrainSource, {
  compilerOptions: {
    module: ts.ModuleKind.ES2022,
    target: ts.ScriptTarget.ES2022,
  },
  fileName: 'worldTerrain.ts',
}).outputText;
const worldTerrain = await import(`data:text/javascript;base64,${Buffer.from(compiledTerrain).toString('base64')}`);

const seaRouteSource = readFileSync('src/game/seaRoute.ts', 'utf8');
const compiledSeaRoute = ts.transpileModule(seaRouteSource, {
  compilerOptions: {
    module: ts.ModuleKind.ES2022,
    target: ts.ScriptTarget.ES2022,
  },
  fileName: 'seaRoute.ts',
}).outputText;
const seaRoute = await import(`data:text/javascript;base64,${Buffer.from(compiledSeaRoute).toString('base64')}`);

const mineCavernSource = readFileSync('src/game/mineCavern.ts', 'utf8');
const compiledMineCavern = ts.transpileModule(mineCavernSource, {
  compilerOptions: {
    module: ts.ModuleKind.ES2022,
    target: ts.ScriptTarget.ES2022,
  },
  fileName: 'mineCavern.ts',
}).outputText;
const mineCavern = await import(`data:text/javascript;base64,${Buffer.from(compiledMineCavern).toString('base64')}`);

const minimapSource = readFileSync('src/game/minimap.ts', 'utf8')
  .replace(/^import type \{ RegionId, WorldDirection \} from '\.\/openWorld';\r?\n/m, '');

const source = readFileSync('src/game/openWorld.ts', 'utf8')
  .replace(/^import \{[^\n]+\} from '\.\/villageExpansion';\r?\n/gm, 'const EXPANDED_VILLAGE_ENABLED = false;\n')
  .replace(
    /^import \{ normalizeExploredCellsByRegion, revealExploredCellsByRegion, type MinimapCellId \} from '\.\/minimap';\r?\n/m,
    `${minimapSource}\n`,
  )
  .replace(
    /^import \{ FARM_VILLAGE_COLLISION_RECTS, FARM_VILLAGE_NO_TILL_RECTS \} from '\.\/villageLayout';\r?\n/m,
    `const FARM_VILLAGE_COLLISION_RECTS = ${JSON.stringify(villageLayout.FARM_VILLAGE_COLLISION_RECTS)};\nconst FARM_VILLAGE_NO_TILL_RECTS = ${JSON.stringify(villageLayout.FARM_VILLAGE_NO_TILL_RECTS)};\n`,
  )
  .replace(
    /import \{\s*MINE_CAVERN_COLLISION_RECTS,[\s\S]*?from '\.\/mineCavern';\r?\n/m,
    `const MINE_CAVERN_COLLISION_RECTS = ${JSON.stringify(mineCavern.MINE_CAVERN_COLLISION_RECTS)};\nconst MINE_CAVERN_ENTRY = ${JSON.stringify(mineCavern.MINE_CAVERN_ENTRY)};\nconst MINE_CAVERN_MAP_ASSET = ${JSON.stringify(mineCavern.MINE_CAVERN_MAP_ASSET)};\nconst MINE_CAVERN_REGION_ID = ${JSON.stringify(mineCavern.MINE_CAVERN_REGION_ID)};\nconst isMineCavernBlocked = ${mineCavern.isMineCavernBlocked.toString()};\n`,
  )
  .replace(
    /import \{\s*SEA_ROUTE_COLLISION_RECTS,[\s\S]*?from '\.\/seaRoute';\r?\n/m,
    `const SEA_ROUTE_COLLISION_RECTS = ${JSON.stringify(seaRoute.SEA_ROUTE_COLLISION_RECTS)};\nconst SEA_ROUTE_MAP_ASSET = ${JSON.stringify(seaRoute.SEA_ROUTE_MAP_ASSET)};\nconst SEA_ROUTE_REGION_ID = ${JSON.stringify(seaRoute.SEA_ROUTE_REGION_ID)};\nconst RIVER_COAST_DOCK_WALKABLE_CELLS = ${JSON.stringify(seaRoute.RIVER_COAST_DOCK_WALKABLE_CELLS)};\nconst isRiverCoastDockWalkable = ${seaRoute.isRiverCoastDockWalkable.toString()};\nconst isSeaRouteBlocked = ${seaRoute.isSeaRouteBlocked.toString()};\n`,
  )
  .replace(
    /^import \{ isTerrainMaskBlocked, isWorldWaterCell \} from '\.\/worldTerrain';\r?\n/m,
    `const WORLD_WATER_ROWS = ${JSON.stringify(worldTerrain.WORLD_WATER_ROWS)};\nconst isWorldWaterCell = (region, x, y) => WORLD_WATER_ROWS[region]?.find((row) => row.y === y)?.ranges.some(([from, to]) => x >= from && x <= to) ?? false;\nconst REGION_TERRAIN_MASKS = ${JSON.stringify(worldTerrain.REGION_TERRAIN_MASKS)};\nconst isTerrainMaskBlocked = ${worldTerrain.isTerrainMaskBlocked.toString()};\n`,
  )
  .replace(
    /import \{\s*WORLD_EXIT_BLUEPRINTS,[\s\S]*?from '\.\/worldComposition';\r?\n/m,
    `const WORLD_EXIT_BLUEPRINTS = ${JSON.stringify(worldComposition.WORLD_EXIT_BLUEPRINTS)};\nconst WORLD_MAP_REGION_ORDER = ${JSON.stringify(worldComposition.WORLD_MAP_REGION_ORDER)};\nconst WORLD_REGION_COORDINATES = ${JSON.stringify(worldComposition.WORLD_REGION_COORDINATES)};\nconst WORLD_REGION_IDS = ${JSON.stringify(worldComposition.WORLD_REGION_IDS)};\n`,
  );
const compiled = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.ES2022,
    target: ts.ScriptTarget.ES2022,
  },
  fileName: 'openWorld.ts',
}).outputText;
const world = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString('base64')}`);

const openingPosition = world.createInitialOpenWorldState().positions['farm-village'];
const mailbox = villageLayout.VILLAGE_PROP_LAYOUT.mailbox;
assert(!world.isRegionBlocked('farm-village', openingPosition.x, openingPosition.y), 'A new game must start on a walkable tile');
const board = villageLayout.VILLAGE_PROP_LAYOUT.board;
for (let x = board.x; x < board.x + board.w; x++) {
  assert(canReachRegionCell('farm-village', openingPosition, { x, y: board.y + board.h }),
    'The front of the board must connect to the public walking route');
  for (let y = board.y; y < board.y + board.h; y++) {
    assert(world.isRegionBlocked('farm-village', x, y) === (y === board.y + board.h - 1),
      'Players can pass behind the notice board while its front posts remain solid');
    const restored = world.getSafeRegionPosition('farm-village', { x, y, facing: 'up' });
    assert(!world.isRegionBlocked('farm-village', restored.x, restored.y) && restored.facing === 'up',
      'A player saved on the future board site must return to a clear tile');
  }
}
assert(Math.hypot(openingPosition.x - mailbox.x, openingPosition.y - mailbox.y) <= 2 && openingPosition.facing === 'left', 'A new farmer must start close enough to face and inspect the mailbox');

const visualGateChecks = [
  ['farm-village', { x: 1, y: 8 }, 'left', 'village-west'],
  ['whisper-forest', { x: 30, y: 8 }, 'right', 'forest-east'],
  ['whisper-forest', { x: 13, y: 1 }, 'up', 'forest-north'],
  ['river-coast', { x: 13, y: 20 }, 'down', 'coast-south'],
  ['river-coast', { x: 30, y: 14 }, 'right', 'coast-east'],
  ['mine-foothill', { x: 1, y: 14 }, 'left', 'mine-west'],
  ['mine-foothill', { x: 12, y: 20 }, 'down', 'mine-south'],
  ['farm-village', { x: 12, y: 1 }, 'up', 'village-north'],
];

for (const [region, position, direction, expectedId] of visualGateChecks) {
  const exit = world.getRegionExit(region, position, direction);
  assert(exit?.id === expectedId, `${expectedId} must trigger from the visible road approach`);
  assert(!world.isRegionBlocked(exit.to, exit.arrival.x, exit.arrival.y), `${expectedId} arrival must not be blocked`);
  assert(exit.arrival.x >= 2 && exit.arrival.x <= world.WORLD_WIDTH - 3, `${expectedId} arrival x must be at least two tiles inside the map`);
  assert(exit.arrival.y >= 2 && exit.arrival.y <= world.WORLD_HEIGHT - 3, `${expectedId} arrival y must be at least two tiles inside the map`);
}

assert(world.REGION_TRANSITION_SWAP_MS >= 300 && world.REGION_TRANSITION_SWAP_MS <= 500, 'Region map swap must wait for a 300-500ms pixel fade');
assert(typeof world.isFarmVillageTillableTerrain === 'function', 'Farm village needs a semantic tillable-terrain guard');
assert(world.isFarmVillageTillableTerrain(6, 18), 'Open village grass outside the old field must be tillable');
assert(!world.isFarmVillageTillableTerrain(6, 10), 'The relocated barn footprint must not be tillable');
assert(!world.isFarmVillageTillableTerrain(12, 8), 'The main village road must not be tillable');
assert(!world.isFarmVillageTillableTerrain(3, 3), 'Building footprints must not be tillable');
assert(!world.isFarmVillageTillableTerrain(31, 8), 'The closed east edge must not be tillable');
assert(!world.isFarmVillageTillableTerrain(0, 10), 'Map edge cells must not be tillable');

assert(world.isRegionBlocked('whisper-forest', 17, 4), 'Forest stream above the bridge must be blocked');
assert(!world.isRegionBlocked('whisper-forest', 15, 8), 'Forest bridge approach must remain walkable');
assert(world.isRegionBlocked('whisper-forest', 13, 11), 'Forest stream below the bridge must be blocked');

function canReachRegionCell(region, start, target) {
  const queue = [start];
  const visited = new Set([`${start.x},${start.y}`]);
  while (queue.length > 0) {
    const current = queue.shift();
    if (current.x === target.x && current.y === target.y) return true;
    for (const delta of [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }]) {
      const next = { x: current.x + delta.x, y: current.y + delta.y };
      const key = `${next.x},${next.y}`;
      if (next.x < 0 || next.x >= world.WORLD_WIDTH || next.y < 0 || next.y >= world.WORLD_HEIGHT || visited.has(key)) continue;
      if (world.isRegionBlocked(region, next.x, next.y)) continue;
      visited.add(key);
      queue.push(next);
    }
  }
  return false;
}

assert(
  canReachRegionCell('river-coast', world.createInitialOpenWorldState().positions['river-coast'], seaRoute.SEA_ROUTE_RETURN.position),
  'River Coast arrival must connect to the ferry dock approach through walkable deck cells',
);
assert(
  canReachRegionCell('mossbell-cavern', world.createInitialOpenWorldState().positions['mossbell-cavern'], mineCavern.MINE_CAVERN_RETURN_APPROACH),
  'Cavern arrival must connect to the return lift through open cave ground',
);

// The boat route's fixed anchors. These sit on water and reef-free sea, which no
// terrain mask covers, so nothing else would notice if a reef rect or the coast
// mask grew over the dock and stranded the ferry.
// The coast-side landing is deliberately absent: the ferry reachability assert
// above already implies it is walkable, so repeating it here could never fire.
const seaAnchors = [
  ['sea route entry', seaRoute.SEA_ROUTE_REGION_ID, seaRoute.SEA_ROUTE_ENTRY.position],
  ['sea route return approach', seaRoute.SEA_ROUTE_REGION_ID, seaRoute.SEA_ROUTE_RETURN_APPROACH],
  ['cavern entry', mineCavern.MINE_CAVERN_REGION_ID, mineCavern.MINE_CAVERN_ENTRY.position],
  ['cavern return approach', mineCavern.MINE_CAVERN_REGION_ID, mineCavern.MINE_CAVERN_RETURN_APPROACH],
];
for (const [label, region, position] of seaAnchors) {
  assert(!world.isRegionBlocked(region, position.x, position.y), `${label} must stay clear at (${position.x},${position.y})`);
}
// Deliberately not asserted here: the deck cells are forced walkable by an early
// return in isRegionBlocked (vacuous), and reaching them is already covered — the
// landing at (6,8) sits in a pocket whose only route is through both deck cells,
// so the ferry-dock reachability assert above fails first if either is cut off.
for (const [label, region, trigger] of [
  ['dock boarding trigger', 'river-coast', seaRoute.RIVER_COAST_DOCK_TRIGGER],
  ['sea route return trigger', seaRoute.SEA_ROUTE_REGION_ID, seaRoute.SEA_ROUTE_RETURN_TRIGGER],
]) {
  let approachable = false;
  for (let y = trigger.y - 1; y <= trigger.y + trigger.h; y += 1) {
    for (let x = trigger.x - 1; x <= trigger.x + trigger.w; x += 1) {
      if (x < 0 || y < 0 || x >= world.WORLD_WIDTH || y >= world.WORLD_HEIGHT) continue;
      if (!world.isRegionBlocked(region, x, y)) approachable = true;
    }
  }
  assert(approachable, `${label} must be approachable from at least one open cell`);
}

const blockedMineTerraces = [
  { x: 5, y: 9, label: 'upper-left cliff pocket' },
  { x: 5, y: 18, label: 'lower-left closed terrace' },
  { x: 21, y: 18, label: 'lower-right closed terrace' },
];
for (const cell of blockedMineTerraces) {
  assert(world.isRegionBlocked('mine-foothill', cell.x, cell.y), `${cell.label} must not be walkable`);
}

const openMineRoutes = [
  { x: 5, y: 14, label: 'west arrival path' },
  { x: 10, y: 14, label: 'western route' },
  { x: 11, y: 15, label: 'southern copper approach' },
  { ...mineCavern.MINE_CAVERN_RETURN.position, label: 'painted mine door approach and lift arrival' },
  { x: 18, y: 9, label: 'previous lift arrival from an older save' },
  { x: 22, y: 14, label: 'eastern stone approach' },
  { x: 26, y: 13, label: 'crystal approach' },
  { x: 12, y: 19, label: 'south exit path' },
];
for (const cell of openMineRoutes) {
  assert(!world.isRegionBlocked('mine-foothill', cell.x, cell.y), `${cell.label} must remain walkable`);
}
const openCavernRoutes = [
  { x: 4, y: 17, label: 'cavern arrival path' },
  { x: 10, y: 17, label: 'west crystal path' },
  { x: 14, y: 9, label: 'central lift bypass' },
  { x: 18, y: 17, label: 'south chamber route' },
  { x: 26, y: 10, label: 'east chamber route' },
];
for (const cell of openCavernRoutes) {
  assert(!world.isRegionBlocked('mossbell-cavern', cell.x, cell.y), `${cell.label} must remain walkable`);
}

function canReachMineCell(target) {
  const queue = [{ x: 2, y: 14 }];
  const visited = new Set(['2,14']);
  while (queue.length > 0) {
    const current = queue.shift();
    if (current.x === target.x && current.y === target.y) return true;
    for (const delta of [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }]) {
      const next = { x: current.x + delta.x, y: current.y + delta.y };
      const key = `${next.x},${next.y}`;
      if (next.x < 0 || next.x >= world.WORLD_WIDTH || next.y < 0 || next.y >= world.WORLD_HEIGHT || visited.has(key)) continue;
      const gate = mineCavern.MINE_FOOTHILL_CAVERN_TRIGGER;
      if (world.isRegionBlocked('mine-foothill', next.x, next.y)
        || (next.x >= gate.x && next.x < gate.x + gate.w && next.y >= gate.y && next.y < gate.y + gate.h)) continue;
      visited.add(key);
      queue.push(next);
    }
  }
  return false;
}
for (const cell of [...openMineRoutes, { x: 12, y: 20, label: 'south gate approach' }]) {
  assert(canReachMineCell(cell), `${cell.label} must connect to the west arrival through walkable terrain`);
}

const foragingSource = readFileSync('src/game/foragingLoop.ts', 'utf8')
  .replace(/import type \{ DayPhase \} from '\.\/villagePulse';/, '')
  .replace(/import type \{ RegionId \} from '\.\/openWorld';/, '')
  .replace(/import \{ FORAGE_SPRITES, NPC_WALK_SPRITES, ORE_SPRITES \} from '\.\/animationCatalog';/, '');
const compiledForaging = ts.transpileModule(
  `${readFileSync('src/game/animationCatalog.ts', 'utf8')}\n${foragingSource}`,
  { compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 }, fileName: 'foragingLoop.ts' },
).outputText;
const foraging = await import(`data:text/javascript;base64,${Buffer.from(compiledForaging).toString('base64')}`);

for (const region of ['mine-foothill', 'mossbell-cavern']) {
  const fresh = foraging.createInitialForagingState();
  const nodes = foraging.getVisibleForageNodes(fresh, region);
  const markers = state => foraging.getVisibleForageNodes(state, region).map(foraging.getForageMapMarker);
  assert(new Set(markers(fresh).map(marker => marker.icon)).size === 4, `${region} must distinguish its four mineable materials`);
  assert(!world.getVisibleMinimapMarkers(markers(fresh), []).length, 'Undiscovered ore must not appear on a floor map');
  for (const node of nodes) {
    const cells = [world.toMinimapCellId(node.x, node.y)];
    const visible = state => world.getVisibleMinimapMarkers(markers(state), cells);
    const item = foraging.FORAGE_ITEM_INFO[node.item];
    const [marker] = visible(fresh);
    assert(visible(fresh).length === 1 && marker.x === node.x + .5 && marker.y === node.y + .5
      && marker.icon === item.asset && marker.label === item.label && existsSync(`public${marker.icon}`),
    `${node.id} must show its actual icon and name at the explored mining tile`);
    const mined = foraging.collectForageNode(fresh, node.id, 1, 'pickaxe').state;
    assert(visible(foraging.normalizeForagingState(JSON.parse(JSON.stringify(mined)))).length === 0,
      `${node.id} must stay off the map after mining and reloading`);
    assert(visible(foraging.syncForagingDay(mined, 2)).length === 1,
      `${node.id} must return to the explored map when it respawns`);
  }
}

// Begin with an actual older save: crafting and wood were absent, other inventory and discoveries survive.
const olderSave = foraging.createInitialForagingState();
delete olderSave.crafted;
delete olderSave.inventory.wood;
olderSave.inventory.herb = 4;
let materials = foraging.normalizeForagingState(olderSave);
assert(materials.inventory.herb === 4 && materials.inventory.wood === 0 && !materials.crafted.length,
  'An old foraging save should retain its inventory without granting new equipment');
const forestWood = foraging.FORAGE_NODES.filter(node => node.region === 'whisper-forest' && node.item === 'wood');
assert(forestWood.length === 2 && new Set(forestWood.map(n => `${n.x},${n.y}`)).size === 2,
  'The forest must supply both pieces for the first basket in one day');
for (const node of forestWood) {
  const pickup = foraging.collectForageNode(materials, node.id, 1, 'hand');
  assert(pickup.quantity === 1 && !foraging.collectForageNode(pickup.state, node.id, 1, 'hand').changed,
    'Each fallen branch should be collectible once by hand each day');
  materials = pickup.state;
}
const heldWood = { 'forage:wood': 1 };
const offer = foraging.getCraftAvailability(materials, 'wood-basket', heldWood);
assert(!offer.canCraft && offer.materials[0].available === 1 && offer.materials[0].reserved === 1,
  'Crafting must exclude the piece reserved in the shipping box');
assert(foraging.craftEquipment(materials, 'wood-basket', heldWood).state === materials,
  'A rejected recipe must leave both equipment and inventory untouched');
const basket = foraging.craftEquipment(materials, 'wood-basket', {}).state;
assert(materials.inventory.wood === 2 && basket.inventory.wood === 0 && basket.crafted.includes('wood-basket'),
  'Crafting the basket consumes exactly two pieces in the same snapshot as ownership');
assert(foraging.craftEquipment(basket, 'wood-basket', {}).state === basket, 'A retry cannot duplicate equipment');
for (const [id, expected] of [['forest-mushroom', 2], ['forest-herb', 2], ['forest-berry', 2], ['forest-fern', 2],
  ['forest-moon-bloom', 1], [forestWood[0].id, 1], ['coast-wood', 1], ['mine-copper', 1]]) {
  const node = foraging.FORAGE_NODES.find(n => n.id === id);
  const pickup = foraging.collectForageNode(basket, id, 2, node.tool);
  assert(pickup.quantity === expected && pickup.state.inventory[node.item] === basket.inventory[node.item] + expected,
    `The basket must give the displayed and stored quantity ${expected} for ${id}`);
}
const regrown = foraging.collectForageNode(basket, forestWood[0].id, 2, 'hand');
assert(!regrown.firstOfType && regrown.state.discovered.filter(item => item === 'wood').length === 1,
  'Spending the last piece must not erase or duplicate its journal entry');
assert(!foraging.collectForageNode(regrown.state, 'mine-copper', 2, 'hand').changed, 'Copper still needs a pickaxe');
const mined = foraging.collectForageNode(regrown.state, 'mine-copper', 2, 'pickaxe').state;
const heldCopper = { 'forage:copper-ore': 1 };
assert(foraging.craftEquipment(mined, 'copper-bobber', heldCopper).state === mined,
  'A copper reservation must block the whole recipe without spending wood');
const craftedBobber = foraging.craftEquipment(mined, 'copper-bobber', {});
const restoredEquipment = foraging.normalizeForagingState(JSON.parse(JSON.stringify(craftedBobber.state)));
assert(craftedBobber.changed && restoredEquipment.inventory.wood === 0 && restoredEquipment.inventory['copper-ore'] === 0
  && restoredEquipment.crafted.length === 2 && foraging.getCraftedBiteBonusMs(restoredEquipment) === 500
  && foraging.getCraftedBiteBonusMs(basket) === 0, 'Both tools and their effects must survive Continue');
assert(!foraging.createInitialForagingState().crafted.length, 'New games start without crafted equipment');

// Jun only uses the cart after taking delivery, even if the player saves or sleeps between steps.
let cartMaterials = foraging.createInitialForagingState();
assert(foraging.deliverMilkCart(cartMaterials) === cartMaterials, 'An empty bag cannot deliver a milk cart');
for (const node of forestWood) cartMaterials = foraging.collectForageNode(cartMaterials, node.id, 1, 'hand').state;
cartMaterials = foraging.collectForageNode(cartMaterials, 'mine-copper', 1, 'pickaxe').state;
assert(foraging.craftEquipment(cartMaterials, 'milk-handcart', heldCopper).state === cartMaterials,
  'Copper reserved for shipping cannot also buy the cart');
const cart = foraging.craftEquipment(cartMaterials, 'milk-handcart', {});
assert(cart.changed && cart.state.inventory.wood === 0 && cart.state.inventory['copper-ore'] === 0);
const carried = foraging.normalizeForagingState(JSON.parse(JSON.stringify(cart.state)));
assert(carried.crafted.includes('milk-handcart') && !carried.milkCartDelivered);
const inUse = foraging.deliverMilkCart(carried);
assert(inUse.milkCartMarketDay === carried.spawnedDay, 'The handoff itself counts as today’s market arrival');
assert(foraging.normalizeForagingState(foraging.syncForagingDay(inUse, 2)).milkCartMarketDay === carried.spawnedDay,
  'Advancing the day must leave the next morning trip available');
assert(inUse.milkCartDelivered && !carried.milkCartDelivered);
assert(foraging.deliverMilkCart(inUse) === inUse, 'Jun cannot receive the same cart twice');
assert(foraging.craftEquipment(inUse, 'milk-handcart', {}).state === inUse, 'The installed cart cannot be duplicated');
assert(foraging.normalizeForagingState(foraging.syncForagingDay(inUse, 2)).milkCartDelivered);
assert(!foraging.normalizeForagingState({ ...olderSave, milkCartDelivered: true }).milkCartDelivered,
  'Old or incomplete saves cannot install an uncrafted cart');

const huntingSource = readFileSync('src/game/huntingLoop.ts', 'utf8')
  .replace(/import type \{ RegionId \} from '\.\/openWorld';/, '');
const compiledHunting = ts.transpileModule(
  huntingSource,
  { compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 }, fileName: 'huntingLoop.ts' },
).outputText;
const hunting = await import(`data:text/javascript;base64,${Buffer.from(compiledHunting).toString('base64')}`);

// Village props and NPC patrols live on the same grid as the buildings, so moving
// a building (or masking terrain) can swallow them. Anchors must stay clear and
// patrol waypoints must stay walkable — a mailbox once ended up inside a farmhouse.
for (const [propId, prop] of Object.entries(villageLayout.VILLAGE_PROP_LAYOUT)) {
  for (let offsetY = 0; offsetY < prop.h; offsetY += 1) {
    for (let offsetX = 0; offsetX < prop.w; offsetX += 1) {
      const x = prop.x + offsetX, y = prop.y + offsetY;
      const overlapsBuilding = villageLayout.FARM_VILLAGE_BUILDING_RECTS.some(rect =>
        x >= rect.x && x < rect.x + rect.w && y >= rect.y && y < rect.y + rect.h);
      assert(
        !overlapsBuilding && worldTerrain.REGION_TERRAIN_MASKS['farm-village'][y][x] === '.'
          && !worldTerrain.isWorldWaterCell('farm-village', x, y),
        `${propId} must stand entirely on clear ground at (${x},${y})`,
      );
    }
  }
}
for (const [npcId, phases] of Object.entries(villageLayout.VILLAGE_NPC_PATROLS)) {
  for (const [phase, patrol] of Object.entries(phases)) {
    for (const [label, point] of [['start', patrol.start], ['end', patrol.end]]) {
      assert(
        !world.isRegionBlocked('farm-village', point.x, point.y),
        `${npcId} ${phase} patrol ${label} must stay on walkable village ground`,
      );
    }
  }
}

const festivalSource = readFileSync('src/game/festivalSystem.ts', 'utf8').replace(/^import type .*;\r?\n/gm, '');
const compiledFestival = ts.transpileModule(festivalSource, {
  compilerOptions: {
    module: ts.ModuleKind.ES2022,
    target: ts.ScriptTarget.ES2022,
  },
  fileName: 'festivalSystem.ts',
}).outputText;
const festival = await import(`data:text/javascript;base64,${Buffer.from(compiledFestival).toString('base64')}`);
for (const [index, spot] of festival.FESTIVAL_NPC_POSITIONS.entries()) {
  assert(
    !world.isRegionBlocked('farm-village', spot.x, spot.y),
    `Festival NPC slot ${index} must stand on walkable village ground`,
  );
}
assert(
  !world.isRegionBlocked('farm-village', festival.FESTIVAL_INTERACTION_POSITION.x, festival.FESTIVAL_INTERACTION_POSITION.y),
  'The festival interaction spot must stay reachable',
);
// Every region's forage nodes, not just the mine: terrain masks add blocked
// cells, so a new mask must never bury a gatherable under a tree or in water.
for (const node of foraging.FORAGE_NODES) {
  assert(!world.isRegionBlocked(node.region, node.x, node.y), `${node.id} must stay on reachable ground in ${node.region}`);
  assert(canReachRegionCell(node.region, world.createInitialOpenWorldState().positions[node.region], node), `${node.id} must connect to the arrival route, not just be stranded on an isolated clear tile`);
}
assert(JSON.stringify(buildMask('whisper-forest')) === JSON.stringify(worldTerrain.REGION_TERRAIN_MASKS['whisper-forest']), 'Published forest mask must match its authoring source');
assert(world.isRegionBlocked('whisper-forest', 7, 13) && world.isRegionBlocked('whisper-forest', 10, 13), 'River cells beside the lower bridge must remain blocked');
const cavernForageNodes = foraging.FORAGE_NODES.filter((node) => node.region === 'mossbell-cavern');
assert(cavernForageNodes.length >= 4, 'Mossbell Cavern must contain a small independent set of ore and crystal nodes');
assert(cavernForageNodes.every((node) => node.tool === 'pickaxe'), 'Cavern resource nodes must preserve the mining tool contract');
for (const track of hunting.HUNTING_TRACKS) {
  assert(!world.isRegionBlocked(track.region, track.position.x, track.position.y), `${track.id} trail must stay on walkable ground`);
  assert(!world.isRegionBlocked(track.region, track.encounter.x, track.encounter.y), `${track.id} encounter must stay on walkable ground`);
}
for (const phase of ['dawn', 'day', 'sunset', 'night']) {
  const position = foraging.getOpenWorldNpcPosition('mine-keeper', phase);
  assert(!world.isRegionBlocked('mine-foothill', position.x, position.y), `Mine keeper ${phase} position must remain walkable`);
}

const unsafeSavedState = world.createInitialOpenWorldState();
unsafeSavedState.currentRegion = 'whisper-forest';
unsafeSavedState.positions = {
  'farm-village': { x: 3, y: 3, facing: 'down' },
  'whisper-forest': { x: 17, y: 4, facing: 'left' },
  'river-coast': { x: 5, y: 5, facing: 'up' },
  'mine-foothill': { x: 5, y: 9, facing: 'right' },
};
const recoveredState = world.normalizeOpenWorldState(unsafeSavedState);
for (const region of world.REGION_IDS) {
  const recovered = recoveredState.positions[region];
  assert(!world.isRegionBlocked(region, recovered.x, recovered.y), `${region} saved position must recover outside collision terrain and buildings`);
}
assert(recoveredState.positions['farm-village'].x !== 3 || recoveredState.positions['farm-village'].y !== 3, 'Farmhouse collision save must move to a safe village tile');
assert(recoveredState.positions['whisper-forest'].x !== 17 || recoveredState.positions['whisper-forest'].y !== 4, 'A save in the forest stream must recover to dry ground');

const initialExploration = world.createInitialOpenWorldState();
assert(initialExploration.exploredCells['farm-village'].length > 0, 'A new save must reveal a small local-map area around the starting position');
assert(initialExploration.exploredCells['mossbell-cavern'].length === 0, 'Undiscovered special regions must keep their local fog opaque');
const revealedMove = world.rememberRegionPosition(initialExploration, { x: 13, y: 3, facing: 'right' });
assert(revealedMove.exploredCells['farm-village'].includes('13:3'), 'Walking must permanently reveal the player cell on the local map');
const legacyWithoutExploration = world.normalizeOpenWorldState({
  ...initialExploration,
  exploredCells: undefined,
});
assert(legacyWithoutExploration.exploredCells['farm-village'].length > 0, 'Legacy saves without fog data must recover a safe explored starting area');
const cavernEntry = world.enterSpecialRegion(initialExploration, mineCavern.MINE_CAVERN_REGION_ID, mineCavern.MINE_CAVERN_ENTRY.position).state;
assert(cavernEntry.exploredCells['mossbell-cavern'].includes(`${mineCavern.MINE_CAVERN_ENTRY.position.x}:${mineCavern.MINE_CAVERN_ENTRY.position.y}`), 'Entering the cavern must reveal its safe arrival area');

const trappedMineState = world.createInitialOpenWorldState();
trappedMineState.currentRegion = 'mine-foothill';
trappedMineState.positions['mine-foothill'] = { x: 5, y: 18, facing: 'right' };
const recoveredMineState = world.normalizeOpenWorldState(trappedMineState);
assert(!world.isRegionBlocked('mine-foothill', recoveredMineState.positions['mine-foothill'].x, recoveredMineState.positions['mine-foothill'].y), 'A save inside the closed mine terrace must recover onto the central path');
assert(
  (recoveredMineState.positions['mine-foothill'].x >= 11 && recoveredMineState.positions['mine-foothill'].x <= 13)
    || (recoveredMineState.positions['mine-foothill'].y >= 13 && recoveredMineState.positions['mine-foothill'].y <= 15),
  'Closed-terrace recovery must land on the central route or south corridor',
);
const trappedCavernState = world.createInitialOpenWorldState();
trappedCavernState.currentRegion = 'mossbell-cavern';
trappedCavernState.positions['mossbell-cavern'] = { x: 9, y: 5, facing: 'right' };
const recoveredCavernState = world.normalizeOpenWorldState(trappedCavernState);
assert(!world.isRegionBlocked('mossbell-cavern', recoveredCavernState.positions['mossbell-cavern'].x, recoveredCavernState.positions['mossbell-cavern'].y), 'A save inside the cavern wall must recover onto open cave ground');

assert(world.getRegionExit('farm-village', { x: 1, y: 8 }, 'right') === null, 'A gate must require outward movement');
assert(world.getRegionExit('farm-village', { x: 20, y: 8 }, 'left') === null, 'A gate must not trigger away from the edge');

let state = world.createInitialOpenWorldState();
for (const exitId of ['village-west', 'forest-north', 'coast-east', 'mine-south']) {
  const exit = world.REGION_EXITS.find((candidate) => candidate.id === exitId);
  assert(exit.from === state.currentRegion, `${exitId} must continue the world loop from ${state.currentRegion}`);
  state = world.enterRegion(state, exit).state;
}
assert(state.currentRegion === 'farm-village', 'Four exits must complete the world loop back to the village');
assert(state.discovered.length === 4, 'World loop must discover all four regions');

// Anti-trap guard: in every land region the initial spawn and all gate arrivals
// must sit on one connected walkable component. This is the safety net for
// terrain-mask work — a mask that severs a gate from the rest of the region
// fails here instead of stranding the player in the browser.
const initialPositions = world.createInitialOpenWorldState().positions;
for (const region of world.LAND_REGION_IDS) {
  const spawn = initialPositions[region];
  assert(!world.isRegionBlocked(region, spawn.x, spawn.y), `${region} initial spawn must be walkable`);
  // The fast-travel post is a signpost standing in the world, so it must be on
  // solid ground (one sat in the river), and its derived arrival must be walkable.
  const post = world.FAST_TRAVEL_POSTS[region];
  assert(post && !world.isRegionBlocked(region, post.x, post.y), `${region} fast-travel post must stand on walkable ground, not water`);
  const postArrival = world.FAST_TRAVEL_ARRIVALS[region];
  assert(!world.isRegionBlocked(region, postArrival.x, postArrival.y), `${region} fast-travel arrival must be walkable`);
  const arrivals = [
    { x: post.x, y: post.y, label: 'fast-travel post' },
    { x: postArrival.x, y: postArrival.y, label: 'fast-travel arrival' },
    ...world.REGION_EXITS
      .filter((exit) => exit.to === region)
      .map((exit) => ({ x: exit.arrival.x, y: exit.arrival.y, label: `${exit.id} arrival` })),
  ];
  for (const cell of arrivals) {
    assert(!world.isRegionBlocked(region, cell.x, cell.y), `${region} ${cell.label} must be walkable`);
    assert(canReachRegionCell(region, spawn, cell), `${region} ${cell.label} must connect to the spawn through walkable terrain`);
  }
}

// Ranch animals wander on sub-tile coordinates inside the fence, right beside the
// barn, so growing or sliding that building would quietly park a cow in a wall.
const villageLifeSource = readFileSync('src/game/villageLife.ts', 'utf8')
  .replace(/^import \{[^\n]+\} from '\.\/villageExpansion';\r?\n/gm, 'const EXPANDED_VILLAGE_ENABLED = false;\n')
  .replace(/^import type .*;\r?\n/gm, '')
  .replace(/import \{ NPC_WALK_SPRITES, PRODUCT_SPRITES, getAnimalRemasterSprite \} from '\.\/animationCatalog';\r?\n/, '');
const compiledVillageLife = ts.transpileModule(
  `const spriteProxy = new Proxy({}, { get: () => '' });\nconst NPC_WALK_SPRITES = new Proxy({}, { get: () => ({ down: ['', ''] }) });\nconst PRODUCT_SPRITES = spriteProxy;\nconst getAnimalRemasterSprite = () => '';\n${villageLifeSource}`,
  { compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 }, fileName: 'villageLife.ts' },
).outputText;
const villageLife = await import(`data:text/javascript;base64,${Buffer.from(compiledVillageLife).toString('base64')}`);
for (const animalId of villageLife.ANIMAL_IDS) {
  for (const phase of ['dawn', 'day', 'sunset', 'night']) {
    const spot = villageLife.getAnimalPosition(animalId, phase);
    const cell = { x: Math.floor(spot.x), y: Math.floor(spot.y) };
    assert(
      !world.isRegionBlocked('farm-village', cell.x, cell.y),
      `${animalId} must stand on clear ranch ground at ${phase} — (${cell.x},${cell.y}) is blocked`,
    );
  }
}

// Golden fingerprint of every collision decision (all regions x 32x22, plus the
// farm-village tillable set). Terrain collision moved from per-region rects into
// REGION_TERRAIN_MASKS; this hash is what proved that refactor byte-identical and
// now pins the result, so any later change to masks, water rows, building
// footprints or the tillable rule has to be deliberate.
// To update: confirm the new blocked set is intended, then paste the hash the
// failure prints.
// 2026-08-28: 17 painted forest path cells, including the lower bridge, restored.
// Barn moved into clear pasture; shop narrowed without changing its door baseline.
// A farmer and Jun can use the mouth of the lane below the ranch. The next
// row is painted tree crowns; a save made there returns to its adjacent grass.
assert(!world.isRegionBlocked('farm-village', 10, 18), 'The ranch lane must remain walkable');
assert(world.isRegionBlocked('farm-village', 9, 19) && world.isRegionBlocked('farm-village', 10, 19),
  'The farmer must stop before entering the painted southern forest');
const forestRecovery = world.getSafeRegionPosition('farm-village', { x: 9, y: 19, facing: 'down' });
assert(!world.isRegionBlocked('farm-village', forestRecovery.x, forestRecovery.y)
  && Math.abs(9 - forestRecovery.x) + Math.abs(19 - forestRecovery.y) === 1,
  'A save on a former forest tile must recover to the neighboring clearing');
// Only these seven fully transparent cells changed in the illustrated village.
// Compare every grid cell with the old full-frame footprints, including the
// artist previews, so a later resize cannot silently open a wall or market post.
// Behind the barn-to-market sign, a villager's head can cover the next walking row.
// The foot tile changes as the patrol crosses the middle of a column, including
// Jun's half-tile lane and vertical steps. Other artwork uses its own silhouette.
for (const id of ['villageKeeper', 'farmerHana', 'rancherJun']) {
  for (const [x, y, footX, footY] of [[14, 9, 14, 10], [14.25, 9, 14, 10], [14.5, 9, 15, 10],
    [14.75, 9, 15, 10], [11, 10.25, 11, 12], [10.5, 15.5, 11, 17]]) {
    const resident = { id, x, y, w: 1, h: 2 };
    const bounds = villageLayout.getVillageResidentWalkingBounds(null, resident);
    assert(bounds.x === footX && bounds.y === footY && bounds.w === 1 && bounds.h === 1,
      `${id} walking bounds should follow the illustrated boots at ${x},${y}`);
    for (const mode of ['code', 'frontage']) {
      assert(villageLayout.getVillageResidentWalkingBounds(mode, resident) === resident,
        `${mode} uses its original resident collision`);
    }
  }
}
const travelPost = { id: 'farmTravelPost', x: 16, y: 8, w: 1, h: 1 };
assert(villageLayout.getVillageResidentWalkingBounds(null, travelPost) === travelPost,
  'The signpost keeps its base when a resident walks past it');

const roofPassages = [[9,4], [20,3], [21,3], [22,3], [23,3], [6,9], [9,9]];
const inAnyRect = (rects, x, y) => rects.some(r => x >= r.x && x < r.x+r.w && y >= r.y && y < r.y+r.h);
for (const [mode, codeBarn] of [[null, false], [null, true], ['code', false], ['frontage', false]]) {
  const solids = villageLayout.getVillageBuildingCollisionRects(mode, codeBarn);
  for (let y = 0; y < world.WORLD_HEIGHT; y++) {
    for (let x = 0; x < world.WORLD_WIDTH; x++) {
      const passage = mode === null && roofPassages.some(([cx, cy]) => cx === x && cy === y && !(codeBarn && cy === 9));
      const expected = inAnyRect(villageLayout.FARM_VILLAGE_BUILDING_RECTS, x, y) && !passage;
      assert(inAnyRect(solids, x, y) === expected, `Building footprint: ${mode}, code barn=${codeBarn}, ${x},${y}`);
    }
  }
}
const propPassages = [[26,5], [27,5], [12,5], [13,5], [3,15], [4,15]];
for (const mode of [null, 'code', 'frontage']) {
  const solids = villageLayout.getVillageFixedPropCollisionRects(mode);
  for (const rect of Object.values(villageLayout.VILLAGE_FIXED_PROPS)) {
    for (let y = rect.y; y < rect.y + rect.h; y++) {
      for (let x = rect.x; x < rect.x + rect.w; x++) {
        const passBehind = mode === null && propPassages.some(([cx, cy]) => cx === x && cy === y);
        assert(inAnyRect(solids, x, y) !== passBehind, `Prop footprint: ${mode}, ${x},${y}`);
        if (mode === null) {
          assert(world.isRegionBlocked('farm-village', x, y) !== passBehind, `Live prop footprint: ${x},${y}`);
        }
      }
    }
  }
}
assert(world.isRegionBlocked('farm-village', 30, 2) && world.isRegionBlocked('farm-village', 29, 1),
  'The trees north and east of the northeastern footpath must stay solid');
for (const [x, y] of [...roofPassages, ...propPassages, [29,2]]) {
  const region = 'farm-village';
  assert(!world.isRegionBlocked(region, x, y), `Illustrated passage must be walkable: ${x},${y}`);
  assert(!world.isFarmVillageTillableTerrain(x, y), `The passage stays clear of crops: ${x},${y}`);
  assert(canReachRegionCell(region, openingPosition, { x, y }), `Reachable from the village entrance: ${x},${y}`);
  const saved = world.rememberRegionPosition(world.createInitialOpenWorldState(), { x, y, facing:'left' });
  const restored = world.normalizeOpenWorldState(JSON.parse(JSON.stringify(saved))).positions[region];
  assert(restored.x === x && restored.y === y && restored.facing === 'left', `Loading must keep a player in the passage: ${x},${y}`);
}
const COLLISION_FINGERPRINT = '8de371815011b6a7e958a46e35bd2ff381c33e4e5b6a0df28da1e1d4246a22e4';
const fingerprintLines = [];
for (const region of world.REGION_IDS) {
  for (let y = 0; y < world.WORLD_HEIGHT; y += 1) {
    let row = '';
    for (let x = 0; x < world.WORLD_WIDTH; x += 1) row += world.isRegionBlocked(region, x, y) ? '#' : '.';
    fingerprintLines.push(`${region} ${String(y).padStart(2)} ${row}`);
  }
}
let tillableRow = '';
for (let y = 0; y < world.WORLD_HEIGHT; y += 1) {
  for (let x = 0; x < world.WORLD_WIDTH; x += 1) tillableRow += world.isFarmVillageTillableTerrain(x, y) ? 't' : '.';
}
fingerprintLines.push(`tillable ${tillableRow}`);
const collisionFingerprint = createHash('sha256').update(fingerprintLines.join('\n')).digest('hex');
assert(
  collisionFingerprint === COLLISION_FINGERPRINT,
  `Collision changed. If intended, update COLLISION_FINGERPRINT to ${collisionFingerprint}`,
);

console.log('open world test passed: visible gate approaches, safe arrivals, directional exits, full region loop, gate reachability, collision fingerprint');
