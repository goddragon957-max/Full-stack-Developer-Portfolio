import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

const source = await readFile(new URL('../src/components/MossbellFarmGame.tsx', import.meta.url), 'utf8');
const css = await readFile(new URL('../src/styles.css', import.meta.url), 'utf8');

const targetSource = await readFile(new URL('../src/game/interactionTarget.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(targetSource, {
  compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 },
}).outputText;
const { getNearestEntity } = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString('base64')}`);
const farmhouse = { id: 'farmhouse', x: 2, y: 3, w: 4, h: 4, range: 3 };
const cook = { id: 'farmerHana', x: 15.875, y: 5 + 1 / 32, w: 1, h: 2, range: 1.8,
  interactionArea: { x: 15, y: 6 + 1 / 32, w: 2, h: 1 } };
const lane = [ { ...farmhouse, id: 'hanaCottage', x: 16 },
  { id: 'villageKeeper', x: 14, y: 9, w: 1, h: 2, range: 2.1 },
  { id: 'farmTravelPost', x: 16, y: 8, w: 1, h: 1, range: 2 }, cook ];
assert.equal(getNearestEntity({ x: 14, y: 7, facing: 'right' }, lane), cook, 'address Hana across the pot');
assert.equal(getNearestEntity({ x: 16, y: 7, facing: 'up' }, lane), cook);
assert.equal(getNearestEntity({ x: 16, y: 7, facing: 'down' }, lane)?.id, 'farmTravelPost');
assert.equal(getNearestEntity({ x: 18, y: 7, facing: 'up' }, lane)?.id, 'hanaCottage');
const mailbox = { id: 'mailbox', x: 1, y: 6, w: 1, h: 1, range: 2 };
assert.equal(getNearestEntity({ x: 2, y: 7, facing: 'left' }, [farmhouse, mailbox])?.id, 'mailbox',
  'the mailbox must be reachable from its safe approach even with a closer house behind the player');
assert.equal(getNearestEntity({ x: 2, y: 7, facing: 'up' }, [farmhouse, mailbox])?.id, 'farmhouse',
  'turning toward the house should still select the nearer building');
assert.equal(getNearestEntity({ x: 12, y: 3, facing: 'left' }, [mailbox]), undefined, 'facing a distant target cannot extend its interaction range');
assert.equal(getNearestEntity({ x: 2, y: 8, facing: 'down' }, [mailbox]), undefined, 'out-of-range targets cannot steal an interaction');
const barn = { id: 'barn', x: 1, y: 16, w: 4, h: 4, range: 3 };
const movingJun = { id: 'rancherJun', x: 5, y: 18, w: 1, h: 2, range: 1.8 };
assert.equal(getNearestEntity({ x: 5, y: 18, facing: 'left' }, [movingJun, barn], 'barn')?.id, 'barn',
  'the in-range quest building must beat a moving NPC that crosses the same interaction approach');
assert.equal(getNearestEntity({ x: 5, y: 18, facing: 'right' }, [movingJun, barn], 'barn')?.id, 'rancherJun',
  'a quest hint must not steal E when the player turns away from the target');
assert.equal(getNearestEntity({ x: 12, y: 18, facing: 'left' }, [movingJun, barn], 'barn'), undefined,
  'a preferred quest target cannot extend the normal interaction range');
const indoorJun = { id: 'indoorJun', x: 17, y: 7, w: 1, h: 2, range: 2.2 };
const sleepingCow = { id: 'indoorCow1', x: 15, y: 8, w: 2, h: 2, range: 2 };
const feedingCalf = { id: 'indoorCow2', x: 18, y: 7, w: 2, h: 2, range: 2 };
const trough = [sleepingCow, feedingCalf, indoorJun];
assert.equal(getNearestEntity({ x: 17, y: 8, facing: 'down' }, trough, 'indoorJun')?.id, 'indoorJun',
  'talking on Jun’s feet at night must reach him even when the farmer is facing away from the center of his sprite');
assert.equal(getNearestEntity({ x: 16, y: 9, facing: 'left' }, trough, 'indoorJun')?.id, 'indoorCow1',
  'turning toward the sleeping cow off Jun’s feet still reaches her');
assert.equal(getNearestEntity({ x: 19, y: 8, facing: 'right' }, trough, 'indoorJun')?.id, 'indoorCow2',
  'the calf remains interactable from its own pen');
assert.match(source, /import \{ getNearestEntity \} from '\.\.\/game\/interactionTarget'/, 'the runtime must use the tested target selector');
assert.match(source, /getNearestEntity\(player, currentEntities, questGuide\.targetId\)/,
  'the runtime must pass the visible first-quest target into the shared selector');

const guideSource = await readFile(new URL('../src/game/questGuide.ts', import.meta.url), 'utf8');
const guideModule = ts.transpileModule(guideSource, { compilerOptions: { module: ts.ModuleKind.ES2022 } }).outputText;
const { getFirstQuestGuide, getFirstQuestStock, getFarmActionLabel, getLateMarketGuide } = await import(`data:text/javascript;base64,${Buffer.from(guideModule).toString('base64')}`);
const plots = [{ id: 'plot-1', stage: 'untilled' }];
assert.match(getFirstQuestGuide('harvest-village-crops', 0, plots).instruction, /괭이/, 'empty fields must teach tilling before asking for a harvest');
assert.match(getFirstQuestGuide('harvest-village-crops', 0, [{ id: 'plot-1', stage: 'tilled' }]).instruction, /씨앗/, 'tilled fields must point to planting');
assert.match(getFirstQuestGuide('harvest-village-crops', 0, [{ id: 'plot-1', stage: 'planted' }]).instruction, /물뿌리개/, 'dry seeds must point to watering');
const readyGuide = getFirstQuestGuide('harvest-village-crops', 2, [...plots, { id: 'plot-2', stage: 'ready' }]);
assert.equal(readyGuide.plotId, 'plot-2', 'a ready crop must be the actual waypoint even when another plot is empty');
assert.equal(readyGuide.progress, '수확 2/3');
assert.equal(getFirstQuestGuide('not-started', 0, plots).targetId, 'mailbox');
assert.equal(getFirstQuestGuide('visit-seed-shop', 0, plots).targetId, 'workshop');
assert.equal(getFirstQuestGuide('deliver-market', 3, plots).targetId, 'market');
assert.equal(getFirstQuestGuide('complete', 3, plots).targetId, null);
for (const room of [null, 'farmhouse', 'shop', 'barn', 'hana-cottage', 'jun-cottage']) {
  const outdoor = room === null;
  assert.equal(getLateMarketGuide('sign', room).targetId, outdoor ? 'market' : 'exitDoor');
  assert.equal(getLateMarketGuide('jun', room).targetId, outdoor ? 'barn' : room === 'barn' || room === 'jun-cottage' ? 'indoorJun' : 'exitDoor');
  assert.equal(getLateMarketGuide('return', room).targetId, outdoor ? 'market' : 'exitDoor');
  assert.equal(getLateMarketGuide('complete', room), undefined);
}
assert.match(getLateMarketGuide('jun', null).instruction, /붉은 헛간/);
assert.match(getLateMarketGuide('sign', null).instruction, /팻말/);
assert.match(getLateMarketGuide('return', 'barn').instruction, /가판대/);
const guide = (items, context = {}, stage = 'harvest-village-crops', harvests = 0) =>
  getFirstQuestGuide(stage, harvests, items, context);
const field = [
  { id: 'growing', stage: 'watered' }, { id: 'resting', stage: 'untilled' }, { id: 'worked', stage: 'tilled' },
];
assert.equal(guide(field).plotId, 'worked', 'the player can sow another bed while the first grows');
const tending = { nearbyPlotId: 'my-bed', seedCount: 3, cropInfo: { carrot: { label: '당근' } } };
for (const stage of ['watered', 'growing-1', 'growing-2', 'ready']) {
  const current = guide([...field, { id: 'my-bed', stage, crop: 'carrot' }], tending, 'harvest-village-crops', 1);
  assert.equal(current.plotId, 'my-bed', 'watering a crop must keep its waypoint through ripening');
  assert.match(current.instruction, /당근/);
  assert.equal(current.progress, '수확 1/3');
  assert.equal(current.tool, undefined, 'waiting and harvesting require no tool change');
}
assert.match(guide([{ id: 'my-bed', stage: 'tilled' }], tending, 'harvest-village-crops', 1).instruction, /이 칸에 씨앗/);
assert.equal(guide(field, {}, 'harvest-village-crops', 2).plotId, 'growing', 'the third crop is already on its way');
assert.equal(guide(field, { seedCount: 0 }).plotId, 'growing', 'already planted crops do not require buying seed');
assert.equal(guide(plots, { seedCount: 0 }).targetId, 'workshop');
assert.match(guide(field, { seedCount: 2, selectedSeedCount: 0 }).instruction, /FARM/);
const shopContext = { interior: 'shop', seedCount: 4 };
assert.equal(guide(plots, shopContext).targetId, 'shopSeedShelf');
assert.equal(guide(plots, { ...shopContext, shelfVisited: true }).targetId, 'exitDoor');
assert.equal(guide(plots, { ...shopContext, shelfVisited: true, seedCount: 0 }).targetId, 'shopSeedShelf');
assert.equal(guide(plots, { interior: 'barn' }, 'not-started').targetId, 'exitDoor');
assert.equal(guide(plots, { carriedCrops: 3, reservedCrops: 2 }, 'deliver-market', 3).targetId, 'shippingBox');
assert.equal(guide(plots, { carriedCrops: 4, reservedCrops: 1 }, 'deliver-market', 3).targetId, 'market');
assert.equal(guide(plots, { carriedCrops: 1 }, 'deliver-market', 3).plotId, 'plot-1');
assert.equal(guide(plots, { carriedCrops: 1 }, 'deliver-market', 3).progress, '납품 준비 1/3');
const beds = [{ id: 'first', stage: 'untilled' }, { id: 'second', stage: 'untilled' }];
assert.equal(guide(beds, { nearbyPlotId: 'second' }).plotId, 'second');
assert.equal(guide(beds).tool, 'hoe');
assert.equal(guide([{ id: 'first', stage: 'tilled' }]).tool, 'seeds');
assert.equal(guide([{ id: 'first', stage: 'planted' }]).tool, 'watering-can');
assert.equal(guide([{ id: 'first', stage: 'ready' }]).tool, undefined);
assert.equal(guide([{ id: 'first', stage: 'ready' }], { ...shopContext, seedCount: 0, shelfVisited: true }).targetId, 'exitDoor');
assert.deepEqual(getFirstQuestStock({
  inventory: { carrot: 2, corn: 1 },
  qualityInventory: { carrot: { normal: 1, silver: 1, gold: 0 }, corn: { normal: 1, silver: 0, gold: 0 } },
}, { 'crop:carrot:normal': 3, 'crop:corn:gold': 1, 'fish:carp': 2 }), { carriedCrops: 3, reservedCrops: 1 });
assert.equal(getFarmActionLabel('ready', 'watering-can'), '수확', 'the live action must switch to harvesting as the crop ripens');
assert.equal(getFarmActionLabel('planted', 'watering-can'), '물주기');
assert.equal(getFarmActionLabel('tilled', 'seeds'), '씨앗 심기');
assert.match(
  source,
  /journal\.map<JournalEntry>\(\(title\) => \(\{ id: `entity-\$\{title\}`/,
  'interior discovery keys should include the location-specific journal title',
);
assert.match(
  source,
  /const fishingHasPriority = fishingSession\.status !== 'idle' \|\| Boolean\(fishingCastTarget\);/,
  'fishing should only preempt nearby interactions for an active cast or a valid shoreline target',
);
assert.match(
  source,
  /fishingHasPriority && interactWithFishing\(\)[\s\S]*interactWithNearbyForage\(\)[\s\S]*const target = nearby/,
  'a valid fishing target should own E while dock and gathering interactions remain reachable away from water',
);
assert.match(source, /data-forage-action-hint=/, 'nearby forage should render a readable world action label');
assert.match(source, /data-interaction-focus=\{interactionFocus\}/, 'the HUD should expose the same interaction priority used by E');
assert.match(css, /\.forage-action-hint\s*\{/, 'forage action label must have explicit readable styling');

console.log('interaction targeting test passed');
