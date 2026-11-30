import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { build } from 'vite';

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const rawSource = readFileSync('src/game/farmLoop.ts', 'utf8')
  .replace(/^import \{[^\n]+\} from '\.\/villageExpansion';\r?\n/gm, 'const EXPANDED_VILLAGE_ENABLED = false;\n').replace(
  /import \{ CROP_SPRITES, SOIL_SPRITES, TOOL_SPRITES \} from '\.\/animationCatalog';/,
  '',
);
const source = `const CROP_SPRITES = new Proxy({}, { get: () => new Proxy({}, { get: () => '' }) });
const SOIL_SPRITES = { untilled: '', tilled: '', watered: '' };
const TOOL_SPRITES = { hoe: '', seeds: '', 'watering-can': '' };
${rawSource}`;
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 },
  fileName: 'farmLoop.ts',
}).outputText;
const farm = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString('base64')}`);

assert(farm.FARM_SAVE_VERSION === 4, 'Expandable plots require farm save version 4');
assert(
  JSON.stringify(farm.FARM_CROPS) === JSON.stringify(['potato', 'strawberry', 'carrot', 'tomato', 'corn', 'pumpkin']),
  'Canonical crop IDs must contain six in-world crops only',
);

const legacy = {
  version: 2,
  selectedTool: 'seeds',
  selectedSeed: 'backend',
  wateringStreak: 8,
  firstHarvested: true,
  plots: [
    { id: 'plot-1', x: 999, y: 999, stage: 'ready', crop: 'frontend', wateredAt: 1234 },
    { id: 'plot-2', stage: 'growing-2', crop: 'backend', wateredAt: 5678 },
    { id: 'plot-3', stage: 'planted', crop: 'bim', wateredAt: null },
  ],
  inventory: { frontend: 7, backend: 5, bim: 3, tomato: 2, corn: 1, pumpkin: 4 },
  qualityInventory: {
    frontend: { normal: 2, silver: 3, gold: 2 },
    backend: { normal: 1, silver: 1, gold: 3 },
    bim: { normal: 0, silver: 2, gold: 1 },
  },
};

const migrated = farm.normalizeFarmState(legacy);
assert(migrated.version === 4, 'Migrated farm state must use the latest version');
assert(migrated.selectedSeed === 'strawberry', 'Legacy backend selection must become strawberry');
assert(migrated.plots[0].crop === 'potato' && migrated.plots[0].stage === 'ready', 'Legacy frontend plot must preserve stage as potato');
assert(migrated.plots[1].crop === 'strawberry', 'Legacy backend plot must become strawberry');
assert(migrated.plots[2].crop === 'carrot', 'Legacy BIM plot must become carrot');
assert(migrated.plots[0].x === 22 && migrated.plots[0].y === 11, 'Saved plot coordinates must not override canonical layout');
assert(migrated.inventory.potato === 7 && migrated.inventory.strawberry === 5 && migrated.inventory.carrot === 3, 'Legacy crop quantities must survive migration');
assert(migrated.qualityInventory.potato.gold === 2, 'Potato quality counts must survive migration');
assert(migrated.qualityInventory.strawberry.gold === 3, 'Strawberry quality counts must survive migration');
assert(migrated.qualityInventory.carrot.silver === 2, 'Carrot quality counts must survive migration');
assert(migrated.wateringStreak === 8 && migrated.firstHarvested, 'Unrelated farm progress must survive migration');
assert(!('frontend' in migrated.inventory) && !('backend' in migrated.inventory) && !('bim' in migrated.inventory), 'Legacy crop keys must not leak into the canonical state');

const initial = farm.createInitialFarmState();
assert(initial.selectedSeed === 'potato', 'New games must begin with potato selected');
assert(Object.keys(initial.inventory).length === 6, 'New games must keep exactly six crops');

// Bundle the actual migration with the same terrain and occupancy APIs used in play.
const recoveryBuild = await build({ configFile: false, logLevel: 'silent', build: {
  write: false, minify: false, lib: { entry: 'src/game/villagePlacementRecovery.ts', formats: ['es'] },
} });
const recoveryUrl = 'data:text/javascript;base64,' + Buffer.from(recoveryBuild[0].output[0].code).toString('base64');
const { recoverVillagePlacements } = await import(recoveryUrl);
const forestCrop = { id: 'field-10-19', x: 10, y: 19, stage: 'watered', crop: 'carrot', wateredAt: 84721 };
const boardBed = { ...forestCrop, id: 'field-27-5', x: 27, y: 5 };
const neighbor = { ...forestCrop, id: 'field-10-18', x: 10, y: 18 };
const legacyFarm = { ...initial, plots: [...initial.plots, forestCrop, boardBed, neighbor] };
const fixedRail = { id: 'ranch-fence-27-4', x: 27, y: 4, kind: 'fence' };
const legacyLife = { fencePieces: [{ id: 'ranch-fence-26-5', x: 26, y: 5, kind: 'gate' }, fixedRail] };
const restored = recoverVillagePlacements(legacyFarm, legacyLife);
const [movedCrop, movedBoardBed, unmoved] = restored.farm.plots.slice(-3);
const [gate, rail] = restored.life.fencePieces;
for (const bed of [movedCrop, movedBoardBed]) {
  assert(bed.stage === 'watered' && bed.wateredAt === 84721 && bed.crop === 'carrot', 'Growing crops keep their clocks');
  assert(bed.id === `field-${bed.x}-${bed.y}`, 'Moved crop IDs follow their saved coordinates');
}
assert(movedCrop.y !== 19 && movedBoardBed.id !== boardBed.id && gate.id !== 'ranch-fence-26-5'
  && gate.kind === 'gate' && gate.id === `ranch-fence-${gate.x}-${gate.y}`, 'Covered crop and gate cells must be salvaged');
const slots = [...restored.farm.plots, ...restored.life.fencePieces].map(p => `${p.x},${p.y}`);
assert(new Set(slots).size === legacyFarm.plots.length + legacyLife.fencePieces.length, 'Salvaged placements cannot collide with other saves');
assert(unmoved === neighbor && rail === fixedRail, 'Other player placements stay exactly where they were');
const unchanged = recoverVillagePlacements(restored.farm, restored.life);
assert(unchanged.farm === restored.farm && unchanged.life === restored.life, 'Repeat loads leave valid saved states untouched');
const normalizedAgain = farm.normalizeFarmState(JSON.parse(JSON.stringify(restored.farm)));
assert(normalizedAgain.plots.some(plot => plot.id === movedCrop.id && plot.wateredAt === 84721), 'Relocated crop persists through normal farm save loading');

const packed = [];
for (let y = 1; y <= 20; y++) {
  for (let x = 1; x <= 30; x++) {
    if ((x === 2 && y === 18) || (y === 19 && x >= 3 && x <= 16) || (x >= 26 && x <= 27 && y >= 5 && y <= 6)) continue;
    packed.push({ ...neighbor, id: `field-${x}-${y}`, x, y });
  }
}
const fullLife = { fencePieces: [] };
const fullFarm = { ...initial, plots: [...packed, forestCrop] };
assert(recoverVillagePlacements(fullFarm, fullLife).farm.plots.at(-1) === forestCrop, 'A full map must never discard a growing crop');
const freedShoulder = { ...fullFarm, plots: fullFarm.plots.filter(p => p.id !== 'field-20-9') };
assert(recoverVillagePlacements(freedShoulder, fullLife).farm.plots.at(-1).id === 'field-20-9',
  'A later load can rescue the overflow crop onto a newly opened grassy shoulder');
globalThis.window = { location: { hostname: 'localhost', port: '4194', search: '?village=expanded' } };
try {
  const expandedRecovery = await import(recoveryUrl + '#expanded');
  const expanded = expandedRecovery.recoverVillagePlacements(legacyFarm, legacyLife);
  assert(expanded.farm === legacyFarm && expanded.life === legacyLife, 'Expanded-village saves use their own layout');
} finally {
  delete globalThis.window;
}

console.log('farm migration test passed: legacy crops, plots, quantities, quality, and progress convert to pure-game IDs');
