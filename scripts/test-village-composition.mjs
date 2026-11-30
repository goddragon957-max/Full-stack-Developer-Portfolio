import { readFileSync } from 'node:fs';
import ts from 'typescript';

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function typeScriptUrl(file, imports = {}) {
  const source = readFileSync(file, 'utf8')
    .replace(/^import \{[^\n]+\} from '\.\/villageExpansion';\r?\n/gm, 'const EXPANDED_VILLAGE_ENABLED = false;\n');
  let compiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.ES2022,
      target: ts.ScriptTarget.ES2022,
    },
    fileName: file,
  }).outputText;
  for (const [specifier, url] of Object.entries(imports)) {
    compiled = compiled.replaceAll(`from '${specifier}'`, `from '${url}'`);
  }
  return `data:text/javascript;base64,${Buffer.from(compiled).toString('base64')}`;
}

function intersects(first, second) {
  return first.x < second.x + second.w
    && first.x + first.w > second.x
    && first.y < second.y + second.h
    && first.y + first.h > second.y;
}

const motion = await import(typeScriptUrl('src/game/npcMotion.ts'));
const layout = await import(typeScriptUrl('src/game/villageLayout.ts'));
const terrain = await import(typeScriptUrl('src/game/worldTerrain.ts'));
const villageLife = await import(typeScriptUrl('src/game/villageLife.ts', {
  './animationCatalog': typeScriptUrl('src/game/animationCatalog.ts'),
}));

const route = {
  start: { x: 3, y: 5 },
  end: { x: 4, y: 5 },
  idleFacing: 'down',
};
const poses = Array.from({ length: motion.NPC_PATROL_CYCLE_TICKS }, (_, tick) => motion.getNpcPatrolPose(route, tick));
const idlePoses = poses.filter((pose) => !pose.moving);
const movingPoses = poses.filter((pose) => pose.moving);

const outboundPoses = poses.filter((pose) => pose.moving && pose.facing === 'right');
const outboundDuration = outboundPoses.length * motion.NPC_PATROL_TICK_MS;
assert(outboundDuration === 1120, 'NPCs retain the original 1.12 second local patrol leg');
assert(motion.NPC_PATROL_CYCLE_TICKS * motion.NPC_PATROL_TICK_MS === 4480, 'A full patrol retains its original rest cadence');
assert(idlePoses.length >= motion.NPC_PATROL_CYCLE_TICKS / 2, 'NPCs must spend at least half of each patrol cycle visibly resting');
assert(idlePoses.every((pose) => pose.frame === motion.NPC_IDLE_FRAME), 'Resting NPCs must use the centered idle frame');
assert(movingPoses.every((pose) => [0, 1, 2].includes(pose.frame)), 'Walking frames must stay within the authored three-frame set');
assert(movingPoses.some((pose) => pose.frame === 0) && movingPoses.some((pose) => pose.frame === 2), 'Walking must use both stride frames');
assert(poses.some((pose) => pose.moving && pose.facing === 'right'), 'Outbound patrol movement must face the travel direction');
assert(poses.some((pose) => pose.moving && pose.facing === 'left'), 'Return patrol movement must face the travel direction');

for (let index = 0; index < poses.length; index += 1) {
  const current = poses[index];
  const next = poses[(index + 1) % poses.length];
  assert(Math.hypot(current.x - next.x, current.y - next.y) <= 0.26, 'NPC patrol snapshots must move in small smooth increments');
}

const { farmhouse, workshop, hanaCottage, market, barn, junCottage } = layout.VILLAGE_BUILDING_LAYOUT;
const scenery = await import(typeScriptUrl('src/game/villageScenery.ts', {
  './villageLayout': typeScriptUrl('src/game/villageLayout.ts'),
  './animationCatalog': typeScriptUrl('src/game/animationCatalog.ts'),
}));
for (const season of ['spring', 'summer', 'autumn', 'winter']) {
  const trees = scenery.getVillageTrees(season, 32);
  const trunks = trees.filter(tree => !tree.canopyFade);
  assert(trunks.length > 0 && trees.length === trunks.length * 2, 'Each orchard tree needs one trunk and one fading crown');
  for (const trunk of trunks) {
    const x = Math.floor((trunk.x + trunk.width / 2) / 32);
    const y = Math.floor((trunk.y + trunk.height) / 32);
    assert(!terrain.isTerrainMaskBlocked('farm-village', x, y), `${trunk.id} must not duplicate a tree on the painted forest boundary`);
    const crown = trees.find(sprite => sprite.id === trunk.id + '-canopy');
    assert(crown?.canopyFade && crown.asset.endsWith(`/${season}-canopy.png`)
      && trunk.asset.endsWith(`/${season}-trunk.png`), 'The seasonal orchard uses matching, independently fading artwork');
    assert(crown.x === trunk.x && crown.y === trunk.y && crown.depth === trunk.depth, 'Crown and trunk must stay aligned');
  }
}
const workyard = scenery.getVillageFarmLandmarks(32).filter(sprite => sprite.id.startsWith('workyard-'));
assert(workyard.length === 4, 'Both village workyards must use the illustrated tools');
for (const tool of workyard) {
  const rect = { x: tool.x / 32, y: tool.y / 32, w: tool.width / 32, h: tool.height / 32 };
  const building = [workshop, barn].find(b => rect.x >= b.x && rect.y >= b.y
    && rect.x + rect.w <= b.x + b.w && rect.y + rect.h <= b.y + b.h);
  assert(building, `${tool.id} must stay inside the existing building footprint`);
  assert(!intersects(rect, { x: building.x + 1.5, y: building.y + building.h - 1, w: 1, h: 1 }),
    `${tool.id} must leave the door visible`);
  assert(readFileSync(`public${tool.asset}`).toString('ascii', 1, 4) === 'PNG', `${tool.id} needs a painted sprite`);
}
const topRow = [farmhouse, workshop, hanaCottage, market];
assert(topRow.every((building) => building.y + building.h === 7), 'All northern village frontages must share the y=7 bottom baseline');
assert(workshop.x + workshop.w <= 11 && hanaCottage.x >= 14, 'The northern buildings must frame the three-tile mine avenue');
assert(barn.x + barn.w <= 11, 'The barn must stay in the western ranch district');
assert(market.x === hanaCottage.x + hanaCottage.w, 'The market must continue the northern main-street frontage');
assert(junCottage.x + junCottage.w <= 5 && junCottage.y >= 10, 'Jun cottage must anchor the southwest ranch district');
assert(!intersects(junCottage, barn), 'Jun cottage and the barn must have separate footprints');
assert(barn.y + barn.h <= 14, 'The barn must stay above the default ranch fence');

const centralAvenue = { x: 0, y: 7, w: 32, h: 3 };
assert(topRow.every((building) => !intersects(building, centralAvenue)), 'Northern buildings must front the main avenue instead of sitting on it');

const topCenters = topRow.map((building) => building.x + building.w / 2);
assert(topCenters[0] < topCenters[1] && topCenters[1] < topCenters[2], 'Northern buildings must remain ordered west to east');

const junNightPatrol = layout.VILLAGE_NPC_PATROLS['rancher-jun'].night;
const junDoor = { x: junCottage.x + Math.floor(junCottage.w / 2), y: junCottage.y + junCottage.h };
assert(Math.hypot(junNightPatrol.start.x - junDoor.x, junNightPatrol.start.y - junDoor.y) <= 1.5, 'Jun must remain within conversation reach of the cottage at night');

const buildingRects = Object.entries(layout.VILLAGE_BUILDING_LAYOUT);
assert(layout.FARM_VILLAGE_BUILDING_RECTS.length === buildingRects.length, 'Collision rectangles must be derived from every placed building');
for (const [buildingId, building] of buildingRects) {
  assert(layout.FARM_VILLAGE_BUILDING_RECTS.some((rect) => (
    rect.x === building.x && rect.y === building.y && rect.w === building.w && rect.h === building.h
  )), `Missing collision rectangle for ${buildingId}`);
}

const propRects = Object.entries(layout.VILLAGE_PROP_LAYOUT);
const defaultFences = villageLife.createInitialVillageLifeState().fencePieces;
const fenceRects = defaultFences.map((piece) => [piece.id, { ...piece, w: 1, h: 1 }]);
const renderedFences = defaultFences.map((piece) => {
  const orientation = villageLife.getRanchFenceOrientation(defaultFences, piece.x, piece.y);
  const size = orientation === 'horizontal' ? 1.24 : orientation === 'vertical' ? 1.18 : 1.12;
  return [piece.id, { x: piece.x + (1 - size) / 2, y: piece.y + (1 - size) / 2, w: size, h: size }];
});
const waterRects = terrain.getWorldWaterCells('farm-village').map((cell) => ({ ...cell, w: 1, h: 1 }));
const terrainRows = terrain.REGION_TERRAIN_MASKS['farm-village'];

const board = layout.VILLAGE_PROP_LAYOUT.board;
const boardVerge = { x: board.x - 1, y: board.y - 1, w: board.w + 2, h: board.h + 2 };
assert(!waterRects.some(water => intersects(boardVerge, water)),
  'The board and the grass immediately around all four edges must clear the shoreline');
const { getNearestEntity } = await import(typeScriptUrl('src/game/interactionTarget.ts'));
for (let x = board.x; x < board.x + board.w; x++) {
  const reader = { x, y: board.y + board.h, facing: 'up' };
  const target = getNearestEntity(reader, [
    { id: 'market', ...market, range: 3 }, { id: 'board', ...board, range: 3 },
  ], 'market');
  assert(target?.id === 'board', 'The board must be readable on both sides even during market delivery');
}

for (const [npcId, phases] of Object.entries(layout.VILLAGE_NPC_PATROLS)) {
  for (const [phase, patrol] of Object.entries(phases)) {
    assert(Math.hypot(patrol.start.x - patrol.end.x, patrol.start.y - patrol.end.y) <= 1, `${npcId} ${phase} patrol must stay local`);
    for (let tick = 0; tick < motion.NPC_PATROL_CYCLE_TICKS; tick += 1) {
      const point = motion.getNpcPatrolPose(patrol, tick);
      const footprint = { ...point, w: 1, h: 2 };
      const label = `${npcId} ${phase} tick ${tick} at (${point.x},${point.y})`;
      for (const [id, obstacle] of [...buildingRects, ...propRects, ...fenceRects]) {
        assert(!intersects(footprint, obstacle), `${label} footprint must clear ${id}`);
      }
      for (let y = Math.floor(footprint.y); y < Math.ceil(footprint.y + footprint.h); y += 1) {
        for (let x = Math.floor(footprint.x); x < Math.ceil(footprint.x + footprint.w); x += 1) {
          assert(terrainRows[y]?.[x] === '.' && !terrain.isWorldWaterCell('farm-village', x, y), `${label} must stay on clear terrain at ${x},${y}`);
        }
      }

      // Runtime PNG bodies are 48px wide on 32px tiles, centered on a 1x2 entity.
      const body = { x: point.x - 0.25, y: point.y, w: 1.5, h: 2 };
      for (const [id, obstacle] of [...buildingRects, ...propRects, ...renderedFences]) {
        assert(!intersects(body, obstacle), `${label} rendered body must clear ${id}`);
      }
      assert(!waterRects.some((water) => intersects(body, water)), `${label} rendered body must clear pond water`);
    }
  }
}

for (const propId of ['mailbox', 'shippingBox', 'board']) {
  const prop = layout.VILLAGE_PROP_LAYOUT[propId];
  assert(!layout.FARM_VILLAGE_PATH_RECTS.some((road) => intersects(prop, road)), `${propId} must sit beside the road instead of blocking it`);
}

const oldBell = layout.VILLAGE_PROP_LAYOUT.oldBell;
for (const [buildingId, building] of buildingRects) {
  if (buildingId === 'market') continue;
  const door = { x:building.x + Math.floor(building.w / 2), y:building.y + building.h, w:1, h:1 };
  assert(![...propRects,...fenceRects].some(([,obstacle]) => intersects(door,obstacle)), `${buildingId} doorway must not be covered by a prop or fence`);
}
assert(oldBell.x >= 11 && oldBell.x + oldBell.w <= 14, 'The old bell must be centered on the round plaza island');
assert(oldBell.y >= 5 && oldBell.y + oldBell.h <= 8, 'The old bell must stay inside the round plaza island');

console.log('village composition test passed: natural patrol cadence, all-phase/tick footprints, prop/fence clearance, dry terrain, aligned buildings, and clear roads');
