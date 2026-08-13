import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const source = readFileSync('src/game/huntingLoop.ts', 'utf8')
  .replace(/import type \{ RegionId \} from '\.\/openWorld';/, '');
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 },
  fileName: 'huntingLoop.ts',
}).outputText;
const hunting = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString('base64')}`);

const initial = hunting.createInitialHuntingState(3);
assert.equal(initial.version, hunting.HUNTING_SAVE_VERSION, 'Initial hunting state must use the current version');
assert.equal(initial.day, 3, 'Initial hunting state must remember the source day');
assert.deepEqual(hunting.getVisibleHuntingTracks(initial, 'whisper-forest'), ['forest-hare-track'], 'Whisper Forest must expose the hare trail at the start of the day');
assert.deepEqual(hunting.getVisibleHuntingTracks(initial, 'mossbell-cavern'), ['crystal-beetle-track'], 'Mossbell Cavern must expose the beetle trail at the start of the day');

const forestTrack = hunting.HUNTING_TRACKS.find((track) => track.id === 'forest-hare-track');
assert(forestTrack?.position && forestTrack?.encounter, 'Every authored hunt track needs a field trail and a separate encounter location');
assert(hunting.getNearestHuntingTrack(initial, 'whisper-forest', forestTrack.position)?.id === 'forest-hare-track', 'The field loop must resolve the nearby forest track from player coordinates');
assert(hunting.HUNTING_WILDLIFE_INFO['forest-hare'].asset.includes('/assets/hunting-v1/sprites/'), 'Wildlife records must use the dedicated original sprite pack');

const inspected = hunting.inspectHuntingTrack(initial, 'forest-hare-track', 3);
assert.equal(inspected.outcome, 'inspected', 'Inspecting a visible trail must activate an encounter');
assert.equal(inspected.state.activeTrail?.trackId, 'forest-hare-track', 'The inspected trail must become the active trail');
assert.deepEqual(hunting.getVisibleHuntingTracks(inspected.state, 'whisper-forest'), [], 'An inspected trail must no longer stay visible as an unopened track');
assert(hunting.getActiveHuntingEncounter(inspected.state, 'whisper-forest')?.wildlifeId === 'forest-hare', 'Inspecting a trail must reveal the matching non-graphic encounter in that region');
assert(hunting.getNearestHuntingEncounter(inspected.state, 'whisper-forest', forestTrack.encounter)?.id === 'forest-hare-track', 'The encounter must resolve from its authored field location');

const wrongResolve = hunting.resolveHuntingEncounter(inspected.state, 'crystal-beetle', 3);
assert.equal(wrongResolve.outcome, 'missing-encounter', 'Resolving the wrong wildlife must fail safely');

const resolved = hunting.resolveHuntingEncounter(inspected.state, 'forest-hare', 3);
assert.equal(resolved.outcome, 'captured', 'Matching the active trail must complete the hunt');
assert.equal(resolved.rewardId, 'soft-hide', 'The hare trail must award the authored first reward');
assert.equal(resolved.state.inventory['soft-hide'], 1, 'Rewards must land in hunting inventory');
assert.deepEqual(resolved.state.journal, ['forest-hare'], 'The first hunt must record the species exactly once');
assert.equal(resolved.state.activeTrail, null, 'Completing a hunt must clear the active trail');
assert.deepEqual(hunting.getVisibleHuntingTracks(resolved.state, 'whisper-forest'), [], 'The same day must not respawn a completed trail');

const duplicateResolve = hunting.resolveHuntingEncounter(resolved.state, 'forest-hare', 3);
assert.equal(duplicateResolve.outcome, 'missing-encounter', 'A completed trail must not resolve twice without a new inspection');

const nextDay = hunting.syncHuntingDay(resolved.state, 4);
assert.equal(nextDay.day, 4, 'Daily sync must advance the stored hunting day');
assert.deepEqual(hunting.getVisibleHuntingTracks(nextDay, 'whisper-forest'), ['forest-hare-track'], 'A new day must refresh the forest trail');
assert.deepEqual(hunting.getVisibleHuntingTracks(nextDay, 'mossbell-cavern'), ['crystal-beetle-track'], 'A new day must refresh the cavern trail');
assert.equal(nextDay.inventory['soft-hide'], 1, 'Daily refresh must preserve earned rewards');
assert.deepEqual(nextDay.journal, ['forest-hare'], 'Daily refresh must preserve discovery records');

const normalized = hunting.normalizeHuntingState({
  version: hunting.HUNTING_SAVE_VERSION,
  day: 6,
  inventory: { 'soft-hide': 2, 'glimmer-core': 1, invalid: 9 },
  journal: ['forest-hare', 'forest-hare', 'crystal-beetle', 'cow'],
  inspectedTrackIds: ['forest-hare-track', 'fake-track'],
  completedTrackIds: ['crystal-beetle-track', 'fake-track'],
  activeTrail: { trackId: 'fake-track', wildlifeId: 'cow', region: 'farm-village' },
});
assert.deepEqual(normalized.journal, ['forest-hare', 'crystal-beetle'], 'Normalization must keep only authored wildlife discoveries without duplicates');
assert.equal(normalized.inventory['soft-hide'], 2, 'Normalization must preserve valid reward counts');
assert.equal(normalized.inventory['glimmer-core'], 1, 'Normalization must preserve cavern reward counts');
assert.equal(normalized.activeTrail, null, 'Normalization must reject impossible active trails');

const sourceText = readFileSync('src/game/huntingLoop.ts', 'utf8');
assert(sourceText.includes("export const HUNTING_STORAGE_KEY = 'portfolio-hunting-loop-v1';"), 'Hunting must persist through its own dedicated storage key');
assert(!sourceText.includes('AnimalId'), 'Hunting must stay separate from ranch animal types');

console.log('hunting loop test passed: daily tracks, inspect, encounter resolution, rewards, normalization, and ranch separation');
