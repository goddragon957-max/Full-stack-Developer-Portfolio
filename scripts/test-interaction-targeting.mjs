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
assert.match(source, /import \{ getNearestEntity \} from '\.\.\/game\/interactionTarget'/, 'the runtime must use the tested target selector');
assert.match(source, /getNearestEntity\(player, currentEntities, questGuide\.targetId\)/,
  'the runtime must pass the visible first-quest target into the shared selector');

const guideSource = await readFile(new URL('../src/game/questGuide.ts', import.meta.url), 'utf8');
const guideModule = ts.transpileModule(guideSource, { compilerOptions: { module: ts.ModuleKind.ES2022 } }).outputText;
const { getFirstQuestGuide, getFarmActionLabel } = await import(`data:text/javascript;base64,${Buffer.from(guideModule).toString('base64')}`);
const plots = [{ id: 'plot-1', stage: 'untilled' }];
assert.match(getFirstQuestGuide('harvest-village-crops', 0, plots).instruction, /괭이/, 'empty fields must teach tilling before asking for a harvest');
assert.match(getFirstQuestGuide('harvest-village-crops', 0, [{ id: 'plot-1', stage: 'tilled' }]).instruction, /씨앗/, 'tilled fields must point to planting');
assert.match(getFirstQuestGuide('harvest-village-crops', 0, [{ id: 'plot-1', stage: 'planted' }]).instruction, /물뿌리개/, 'dry seeds must point to watering');
const readyGuide = getFirstQuestGuide('harvest-village-crops', 2, [...plots, { id: 'plot-2', stage: 'ready' }]);
assert.equal(readyGuide.plotId, 'plot-2', 'a ready crop must be the actual waypoint even when another plot is empty');
assert.match(readyGuide.instruction, /2\/3/);
assert.equal(getFirstQuestGuide('not-started', 0, plots).targetId, 'mailbox');
assert.equal(getFirstQuestGuide('visit-seed-shop', 0, plots).targetId, 'workshop');
assert.equal(getFirstQuestGuide('inspect-barn', 3, plots).targetId, 'barn');
assert.equal(getFirstQuestGuide('return-to-board', 3, plots).targetId, 'board');
assert.equal(getFirstQuestGuide('complete', 3, plots).targetId, null);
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
