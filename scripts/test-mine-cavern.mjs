import { existsSync, readFileSync } from 'node:fs';
import ts from 'typescript';

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function readRequired(path) {
  assert(existsSync(path), `Missing mine-cavern file: ${path}`);
  return readFileSync(path, 'utf8');
}

function readPngSize(path) {
  const image = readFileSync(path);
  assert(image.subarray(1, 4).toString('ascii') === 'PNG', `${path} must be a PNG`);
  return { width: image.readUInt32BE(16), height: image.readUInt32BE(20) };
}

const moduleSource = readRequired('src/game/mineCavern.ts');
const compiled = ts.transpileModule(moduleSource, {
  compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 },
  fileName: 'mineCavern.ts',
}).outputText;
const cavern = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString('base64')}`);

assert(cavern.MINE_CAVERN_REGION_ID === 'mossbell-cavern', 'The cave needs a stable region id');
assert(cavern.MINE_CAVERN_ENTRY.region === 'mossbell-cavern', 'Mine Foothill cave gate must arrive in the cavern');
assert(cavern.MINE_CAVERN_RETURN.region === 'mine-foothill', 'The cavern return route must land back in Mine Foothill');
assert(!cavern.isMineCavernBlocked(cavern.MINE_CAVERN_ENTRY.position.x, cavern.MINE_CAVERN_ENTRY.position.y), 'The cavern arrival tile must be walkable');
assert(!cavern.isMineCavernBlocked(cavern.MINE_CAVERN_RETURN_APPROACH.x, cavern.MINE_CAVERN_RETURN_APPROACH.y), 'The return approach tile must be walkable');
for (const rect of cavern.MINE_CAVERN_COLLISION_RECTS) {
  assert(cavern.isMineCavernBlocked(rect.x, rect.y), `Cavern obstacle ${rect.x},${rect.y} must block movement`);
}

const mapPath = 'public/assets/mine-cavern-v1/maps/mossbell-cavern.png';
const mapSize = readPngSize(mapPath);
assert(mapSize.width === 512 && mapSize.height === 352, 'Mossbell Cavern map must stay at the 512x352 runtime resolution');

const openWorld = readRequired('src/game/openWorld.ts');
const component = readRequired('src/components/MossbellFarmGame.tsx');
const seasonSystem = readRequired('src/game/seasonSystem.ts');
const audioSystem = readRequired('src/game/audioSystem.ts');
const worldRegions = readRequired('src/game/phaser/worldRegions.ts');

assert(openWorld.includes("WorldRegionId | typeof SEA_ROUTE_REGION_ID | typeof MINE_CAVERN_REGION_ID"), 'Open-world state must persist the cavern as a special region');
assert(openWorld.includes('LAND_REGION_IDS.every'), 'WORLD EXPLORER must still require the four connected land regions only');
assert(!/WORLD_MAP_REGION_ORDER[^\n]*mossbell-cavern/.test(openWorld), 'The cavern must not break the 2x2 land-map composition');
assert(seasonSystem.includes('MINE_CAVERN_MAP_ASSET'), 'Season map selection must use the invariant cavern map');
assert(audioSystem.includes("'mossbell-cavern': 'mine-day'"), 'The cavern should reuse the mine ambience track');
assert(worldRegions.includes("'mossbell-cavern': []"), 'Phaser region data must register the cavern without land NPCs');
assert(component.includes("id: 'mineCavernGate'"), 'Mine Foothill needs an in-world cave entry interaction');
assert(component.includes("id: 'cavernReturnLift'"), 'Mossbell Cavern needs an in-world return interaction');
assert(component.includes('MINE_CAVERN_ENTRY.region'), 'Cave entry must use the persisted special-region route');
assert(component.includes('MINE_CAVERN_RETURN.region'), 'Cave return must use the persisted special-region route');
assert(component.includes('const interactWithSpecialRegionGate = useCallback'), 'Special-region gates need an explicit interaction path');
assert(
  component.indexOf("if (scene === 'outside' && interactWithSpecialRegionGate()) return;")
    < component.indexOf("if (scene === 'outside' && interactWithNearbyForage()) return;"),
  'Special-region gates must take priority over nearby forage so an entry cannot be intercepted by ore',
);

console.log('mine cavern test passed: special-region contract, invariant map, collision, and entry-return wiring');
