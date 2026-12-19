import { existsSync, readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';
import {
  JOB_DEFINITIONS,
  JOB_IDS,
  awardJobXp,
  createInitialJobState,
  getJobFishingBiteBonusMs,
  getJobForageBonusYield,
  getJobLevelInfo,
  getJobMiningBonusYield,
  normalizeJobState,
  switchJob,
} from '../src/game/jobSystem.ts';
import {
  SUNMEADOW_LANDMARKS,
  SUNMEADOW_REGION_ID,
  SUNMEADOW_TERRAIN_MASK,
  getRegionGlowSpots,
  getRoadSignsForRegion,
  getSunmeadowMapAsset,
  isFarmVillageEastGateway,
  isSunmeadowBlocked,
  isSunmeadowWestGateway,
} from '../src/game/sunmeadowExpansion.ts';
import { EXPANDED_NPCS, getExpandedNpcsForRegion } from '../src/game/expandedNpcs.ts';

function loadTsModule(path, stubs = {}) {
  const source = readFileSync(path, 'utf8');
  const transpiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const mod = { exports: {} };
  runInNewContext(transpiled, {
    module: mod,
    exports: mod.exports,
    require: (spec) => {
      if (spec in stubs) return stubs[spec];
      throw new Error(`Unexpected require(${spec}) from ${path}`);
    },
    URLSearchParams,
  });
  return mod.exports;
}

const villageExpansionStub = {
  EXPANDED_VILLAGE_ENABLED: false,
  EXPANDED_VILLAGE_SIZE: { width: 32, height: 22 },
  EXPANDED_VILLAGE_PLAN: { buildings: [], plaza: { x: 0, y: 0, w: 0, h: 0 }, roads: [], yards: [] },
  isExpandedTerrainBlocked: () => false,
  isExpandedWater: () => false,
};
const { REGION_TERRAIN_MASKS, WORLD_WATER_ROWS } = loadTsModule('src/game/worldTerrain.ts', {
  './villageExpansion': villageExpansionStub,
});
const { FARM_VILLAGE_COLLISION_RECTS } = loadTsModule('src/game/villageLayout.ts', {
  './villageExpansion': villageExpansionStub,
});

const failures = [];
function assert(condition, message) {
  if (!condition) failures.push(message);
}

function readPngDimensions(path) {
  const buf = readFileSync(path);
  assert(buf.slice(0, 8).toString('hex') === '89504e470d0a1a0a', `${path} is not a valid PNG`);
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

// 1. Skill & Craft Guide
assert(existsSync('.agents/skills/mossbell-visual-craft/SKILL.md'), 'Missing mossbell-visual-craft SKILL.md');
assert(existsSync('docs/MOSSBELL-CRAFT-GUIDE.md'), 'Missing docs/MOSSBELL-CRAFT-GUIDE.md');

// 2. Job System
assert(JOB_IDS.length === 5, `Expected 5 jobs, got ${JOB_IDS.length}`);
for (const jobId of JOB_IDS) {
  const def = JOB_DEFINITIONS[jobId];
  assert(Boolean(def && def.name && def.perks.length >= 3 && def.rankTitles.length === 5), `Incomplete job definition for ${jobId}`);
}
let jobState = createInitialJobState();
assert(jobState.activeJob === 'farmer', 'Initial job should be farmer');
const harvestRes = awardJobXp(jobState, 'harvest', 26);
assert(harvestRes.gainedXp === 52, `Farmer harvest should gain 2x XP (52), got ${harvestRes.gainedXp}`);
assert(harvestRes.leveledUp === true, 'Gaining 52 XP should reach Lv.2');
assert(harvestRes.bonusGold >= 12, `Farmer harvest should award bonus gold, got ${harvestRes.bonusGold}`);
jobState = harvestRes.state;
const switched = switchJob(jobState, 'explorer');
assert(switched.activeJob === 'explorer', 'Job switch should activate explorer');
assert(switched.xpByJob.farmer === 52, 'Switching jobs must preserve previous job XP');
assert(switched.jobChanges === 1, 'Job change count should increment');
const levelInfo = getJobLevelInfo(switched.xpByJob.farmer, 'farmer');
assert(levelInfo.level === 2, `Expected farmer Lv.2, got ${levelInfo.level}`);
assert(getJobFishingBiteBonusMs('angler') > 0 && getJobFishingBiteBonusMs('farmer') === 0, 'Only angler gets bite bonus');
assert(getJobMiningBonusYield('miner', 0.2) === 1 && getJobMiningBonusYield('farmer', 0.2) === 0, 'Only miner gets mining yield bonus');
assert(getJobForageBonusYield('explorer', 0.2) === 1 && getJobForageBonusYield('farmer', 0.2) === 0, 'Only explorer gets forage bonus');
const normalized = normalizeJobState({ activeJob: 'invalid', xpByJob: { miner: 130 } });
assert(normalized.activeJob === 'farmer' && normalized.xpByJob.miner === 130, 'normalizeJobState should sanitize invalid job and preserve valid XP');

// 3. Sunmeadow Plaza Expansion Maps, Gateways, Collision & Road Signs
assert(SUNMEADOW_TERRAIN_MASK.length === 22 && SUNMEADOW_TERRAIN_MASK.every((row) => row.length === 32), 'SUNMEADOW_TERRAIN_MASK must be 32x22');
for (const regionSlug of ['sunmeadow-plaza', 'whisper-forest', 'river-coast', 'mine-foothill']) {
  for (const season of ['spring', 'summer', 'autumn', 'winter']) {
    const assetPath = `public/assets/expansion-v1/maps/${regionSlug}-${season}.png`;
    assert(existsSync(assetPath), `Missing seasonal map asset: ${assetPath}`);
    if (existsSync(assetPath)) {
      const dims = readPngDimensions(assetPath);
      assert(dims.width === 1024 && dims.height === 704, `${assetPath} should be 1024x704, got ${dims.width}x${dims.height}`);
    }
  }
}
assert(isFarmVillageEastGateway(30, 8, 'right'), 'Farm Village east gateway should trigger at (30,8) right');
assert(!isFarmVillageEastGateway(28, 8, 'right'), 'Farm Village east gateway should not trigger mid-road');
assert(isSunmeadowWestGateway(0, 10, 'left'), 'Sunmeadow west gateway should trigger at (0,10) left');
assert(!isSunmeadowBlocked(1, 10), 'Sunmeadow arrival tile (1,10) must be walkable');
assert(!isSunmeadowBlocked(27, 10) && !isSunmeadowBlocked(28, 10), 'Sunmeadow east wooden bridge must be walkable');

for (const lm of SUNMEADOW_LANDMARKS) {
  assert(!isSunmeadowBlocked(lm.doorX, lm.doorY), `Sunmeadow landmark ${lm.id} door (${lm.doorX},${lm.doorY}) must be walkable`);
}

for (const region of ['farm-village', SUNMEADOW_REGION_ID, 'whisper-forest', 'river-coast', 'mine-foothill']) {
  assert(getRoadSignsForRegion(region).length >= 1, `Expected at least 1 road sign in ${region}`);
}
assert(getRegionGlowSpots(SUNMEADOW_REGION_ID, 32).length >= 6, 'Sunmeadow Plaza should have warm plaza lights');
assert(getRegionGlowSpots('mine-foothill', 32).some((g) => g.tone === 'crystal'), 'Mine Foothill should have crystal glow spots');

// 4. All 8 Expanded NPCs: Assets & Walkable Patrol Verification
function isClassicRegionBlocked(region, x, y) {
  const row = REGION_TERRAIN_MASKS[region]?.[y];
  if (!row || row[x] === '#' || row[x] === '~') return true;
  const waterRows = WORLD_WATER_ROWS[region] ?? [];
  for (const wr of waterRows) {
    if (wr.y === y && wr.ranges.some(([a, b]) => x >= a && x <= b)) return true;
  }
  if (region === 'farm-village') {
    for (const rect of FARM_VILLAGE_COLLISION_RECTS) {
      if (x >= rect.x && x < rect.x + rect.w && y >= rect.y && y < rect.y + rect.h) return true;
    }
  }
  return false;
}

assert(EXPANDED_NPCS.length === 8, `Expected 8 expanded NPCs, got ${EXPANDED_NPCS.length}`);
assert(getExpandedNpcsForRegion(SUNMEADOW_REGION_ID).length === 3, 'Sunmeadow Plaza should have 3 NPCs');
assert(getExpandedNpcsForRegion('farm-village').length === 2, 'Farm Village should have 2 new NPCs');

for (const npc of EXPANDED_NPCS) {
  for (const file of ['idle.png', 'walk-0.png', 'walk-1.png', 'portrait.png']) {
    const full = `public${npc.spriteBase}/${file}`;
    assert(existsSync(full), `Missing NPC asset: ${full}`);
    if (existsSync(full)) {
      const dims = readPngDimensions(full);
      if (file === 'portrait.png') {
        assert(dims.width === 64 && dims.height === 64, `${full} expected 64x64, got ${dims.width}x${dims.height}`);
      } else {
        assert(dims.width === 48 && dims.height === 64, `${full} expected 48x64, got ${dims.width}x${dims.height}`);
      }
    }
  }
  for (const [phase, route] of Object.entries(npc.patrol)) {
    for (const [label, pt] of [['start', route.start], ['end', route.end]]) {
      const blocked = npc.region === SUNMEADOW_REGION_ID
        ? isSunmeadowBlocked(pt.x, pt.y)
        : isClassicRegionBlocked(npc.region, pt.x, pt.y);
      assert(!blocked, `NPC ${npc.id} (${npc.region}) ${phase}.${label} (${pt.x},${pt.y}) is blocked!`);
    }
  }
  const lines = npc.greeting('day', 'spring', 'explorer');
  assert(Array.isArray(lines) && lines.length >= 2, `NPC ${npc.id} greeting must return >= 2 lines`);
}

if (failures.length > 0) {
  console.error('EXPANSION/JOBS/NPCS TEST FAILED:');
  for (const failure of failures) console.error(`  - ${failure}`);
  process.exit(1);
}

console.log(`PASS: expansion, jobs (${JOB_IDS.length}), Sunmeadow Plaza (4 seasons), and ${EXPANDED_NPCS.length} NPCs verified.`);
