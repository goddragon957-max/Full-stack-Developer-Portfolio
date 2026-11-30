import { existsSync, readFileSync } from 'node:fs';
import ts from 'typescript';

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const path = 'src/game/interiorWorld.ts';
assert(existsSync(path), 'interiorWorld.ts must define the building interior domain');
const compiled = ts.transpileModule(readFileSync(path, 'utf8')
  .replace(/^import \{[^\n]+\} from '\.\/villageExpansion';\r?\n/gm, 'const EXPANDED_VILLAGE_ENABLED = false;\n'), {
  compilerOptions: {
    module: ts.ModuleKind.ES2022,
    target: ts.ScriptTarget.ES2022,
  },
  fileName: 'interiorWorld.ts',
}).outputText;
const interiors = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString('base64')}`);

assert(interiors.INTERIOR_IDS.length === 5, 'Exactly five major village interiors must be available');
assert(interiors.INTERIOR_SAVE_VERSION === 2, 'Interior persistence must include the last outdoor location');
const expectedBuildings = {
  farmhouse: 'farmhouse',
  workshop: 'shop',
  barn: 'barn',
  hanaCottage: 'hana-cottage',
  junCottage: 'jun-cottage',
};

for (const [buildingId, interiorId] of Object.entries(expectedBuildings)) {
  assert(interiors.getInteriorIdForBuilding(buildingId) === interiorId, `${buildingId} must enter ${interiorId}`);
  const info = interiors.INTERIOR_INFO[interiorId];
  assert(existsSync(`public${info.mapAsset}`), `${interiorId} runtime map must exist`);
  assert(info.interactions.length >= 3, `${interiorId} needs meaningful room interactions`);
  assert(info.interactions.some((interaction) => interaction.kind === 'exit'), `${interiorId} needs an exit interaction`);
  assert(!interiors.isInteriorBlocked(interiorId, info.entry.x, info.entry.y), `${interiorId} entry must be walkable`);
  assert(!interiors.isInteriorBlocked(interiorId, 11, 14), `${interiorId} exit mat must be walkable`);
  assert(info.outsideReturn.x >= 0 && info.outsideReturn.x < 32, `${interiorId} outside return x must be safe`);
  assert(info.outsideReturn.y >= 0 && info.outsideReturn.y < 22, `${interiorId} outside return y must be safe`);
}

// Each row lists the columns of exposed floor visible in the painted room.
const floorRows = {
  shop: { 6: [3, 4, 5, 6, 7, 8, 9], 12: [4, 5] },
  farmhouse: { 5: [13, 14, 15, 16], 6: [13, 14, 15, 16, 18, 19, 20, 21], 11: [2, 3, 4, 5] },
  barn: { 5: [20, 21], 6: [5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18], 10: [3, 4, 5], 11: [3, 4, 5], 12: [5] },
  'hana-cottage': { 10: [18, 19] },
  'jun-cottage': { 5: [14], 6: [14, 15, 16, 17, 18], 8: [19], 9: [14, 15, 16, 17, 18, 19], 10: [14, 18, 19], 12: [20] },
};
for (const id of interiors.INTERIOR_IDS) {
  const { interactions } = interiors.INTERIOR_INFO[id];
  for (let y = 0; y < interiors.INTERIOR_WORLD_HEIGHT; y++) {
    for (let x = 0; x < interiors.INTERIOR_WORLD_WIDTH; x++) {
      const wall = y < 2 || x < 2 || x >= 22 || (y === 15 && (x < 10 || x >= 14));
      const furniture = interactions.some((item) => item.solid
        && x >= item.x && x < item.x + item.w && y >= item.y && y < item.y + item.h);
      const floor = floorRows[id]?.[y]?.includes(x) ?? false;
      const cell = `${id} at (${x}, ${y})`;
      assert(!floor || (furniture && !wall), `Expected a furniture edge at ${cell}`);
      assert(interiors.isInteriorBlocked(id, x, y) === (wall || (furniture && !floor)), `Painted collision at ${cell}`);
      assert(interiors.isInteriorBlocked(id, x, y, false) === (wall || furniture), `Code-drawn collision at ${cell}`);
    }
  }
}

const forbidden = /portfolio|react|typescript|\bbim\b|backend|frontend|server|skill|project|contact|resume/i;
assert(!forbidden.test(JSON.stringify(interiors.INTERIOR_INFO)), 'Interior copy must contain only in-world game language');

const normalized = interiors.normalizeInteriorSave({ version: 1, currentInterior: 'shop' });
assert(normalized.currentInterior === 'shop', 'Valid interior save must restore');
assert(normalized.lastOutdoor.region === 'farm-village', 'Legacy interior saves must recover a safe village outdoor location');
assert(interiors.normalizeInteriorSave({ version: 1, currentInterior: 'unknown' }).currentInterior === null, 'Invalid interior save must recover outside');

const savedInside = interiors.normalizeInteriorSave({
  version: 2,
  currentInterior: 'hana-cottage',
  lastOutdoor: { region: 'whisper-forest', position: { x: 18, y: 12, facing: 'left' } },
});
assert(savedInside.currentInterior === 'hana-cottage', 'Current room must survive an interior v2 refresh');
assert(savedInside.lastOutdoor.region === 'whisper-forest', 'Last outdoor region must survive an interior v2 refresh');
assert(savedInside.lastOutdoor.position.x === 18 && savedInside.lastOutdoor.position.y === 12, 'Last outdoor position must survive an interior v2 refresh');

assert(interiors.getInteriorActors('shop', 'day').some((actor) => actor.id === 'shopKeeper'), 'The seed shop needs a daytime owner conversation');
assert(interiors.getInteriorActors('barn', 'night').filter((actor) => actor.kind === 'animal').length === 5, 'All five animals must visibly return to the barn at night');
assert(interiors.getInteriorActors('hana-cottage', 'night').some((actor) => actor.id === 'indoorHana'), 'Hana must return home at night');
assert(interiors.getInteriorActors('jun-cottage', 'dawn').some((actor) => actor.id === 'indoorJun'), 'Jun must be at home around dawn');

for (const phase of ['dawn', 'day', 'sunset', 'night']) {
  const actors = interiors.getInteriorActors('barn', phase, true);
  const jun = actors.find(actor => actor.id === 'indoorJun');
  const calf = actors.find(actor => actor.id === 'indoorCow2');
  assert(jun?.x === 17 && jun.y === 7 && jun.facing === 'right', 'Jun must wait just beside the trough');
  assert(calf?.animalPose === 'idle' && calf.x === jun.x + jun.w && calf.y === jun.y, 'The calf must feed beside Jun');
  assert(calf.x + calf.w === interiors.INTERIOR_INFO.barn.interactions.find(item => item.id === 'barnFeedBin').x, 'The calf must reach the side of the trough');
  assert(actors.filter(actor => actor.kind === 'animal').length === (phase === 'night' ? 5 : 1), 'Only the calf stays in the barn during story daylight');
  assert(new Set(actors.map(actor => actor.id)).size === actors.length, 'The feeding calf cannot also appear in its old night position');
  for (const actor of [jun, calf]) {
    for (let y = actor.y; y < actor.y + actor.h; y++) {
      for (let x = actor.x; x < actor.x + actor.w; x++) {
        assert(!interiors.isInteriorBlocked('barn', x, y, false), 'Neither figure overlaps the trough or stall');
      }
    }
  }
  assert(interiors.getInteriorActors('jun-cottage', phase, true).some(actor => actor.id === 'indoorJun'), 'Jun can also be met at home');
  assert(interiors.getInteriorActors('barn', phase).every(actor => actor.id !== 'indoorJun' && !actor.animalPose), 'The ordinary schedule resumes after the meeting');
}

console.log('interior world test passed: five buildings, unique maps, safe doors, collision, save recovery, pure game copy');
