import assert from 'node:assert/strict';
import {
  MOVE_INTERVAL_MS,
  getActiveMovementDirection,
  isMoveStepDue,
  pressMovementKey,
  releaseMovementKey,
  resolveMovementKeyRelease,
} from '../src/game/movementInput.ts';

const rightHeld = pressMovementKey([], { code: 'ArrowRight', direction: 'right' });
assert.deepEqual(rightHeld, [{ code: 'ArrowRight', direction: 'right' }], 'The first pressed direction must become active.');
assert.equal(getActiveMovementDirection(rightHeld), 'right', 'A held key must resolve to one active cardinal direction.');

const rightThenDown = pressMovementKey(rightHeld, { code: 'ArrowDown', direction: 'down' });
assert.deepEqual(rightThenDown, [{ code: 'ArrowRight', direction: 'right' }, { code: 'ArrowDown', direction: 'down' }], 'The newest distinct key must take priority without discarding the held fallback.');
assert.equal(getActiveMovementDirection(rightThenDown), 'down', 'The newest distinct key must win rather than combining into diagonal movement.');

const repeatedRight = pressMovementKey(rightThenDown, { code: 'ArrowRight', direction: 'right' }, true);
assert.deepEqual(repeatedRight, [{ code: 'ArrowRight', direction: 'right' }, { code: 'ArrowDown', direction: 'down' }], 'OS key-repeat must not steal priority back from the newer held direction.');
assert.equal(getActiveMovementDirection(repeatedRight), 'down', 'Key-repeat must preserve the current active direction.');

const downReleased = releaseMovementKey(repeatedRight, 'ArrowDown');
assert.deepEqual(downReleased, [{ code: 'ArrowRight', direction: 'right' }], 'Releasing the active key must resume the still-held fallback direction.');
assert.equal(getActiveMovementDirection(downReleased), 'right', 'Only one cardinal direction may drive the next tile step.');
assert.deepEqual(releaseMovementKey(downReleased, 'ArrowRight'), [], 'Releasing the final key must clear held movement.');

const directionSwitchRelease = resolveMovementKeyRelease(rightThenDown, 'ArrowDown');
assert.deepEqual(directionSwitchRelease.keys, [{ code: 'ArrowRight', direction: 'right' }], 'Releasing the active direction must preserve the still-held fallback key.');
assert.equal(directionSwitchRelease.activeDirection, 'right', 'The fallback direction must become active immediately.');
assert.equal(directionSwitchRelease.shouldMoveImmediately, true, 'A released active direction must immediately resume a different held fallback direction.');

const duplicateRight = pressMovementKey(rightHeld, { code: 'KeyD', direction: 'right' });
assert.equal(getActiveMovementDirection(releaseMovementKey(duplicateRight, 'ArrowRight')), 'right', 'Releasing one of two same-direction keys must keep the other held key active.');
assert.deepEqual(releaseMovementKey(duplicateRight, 'KeyD'), [{ code: 'ArrowRight', direction: 'right' }], 'Releasing the newer alias key must keep the original key active.');
const sameDirectionRelease = resolveMovementKeyRelease(duplicateRight, 'KeyD');
assert.equal(sameDirectionRelease.activeDirection, 'right', 'A same-direction alias release must keep its remaining direction active.');
assert.equal(sameDirectionRelease.shouldMoveImmediately, false, 'A same-direction alias release must not create an extra movement step.');
const inactiveDirectionRelease = resolveMovementKeyRelease(rightThenDown, 'ArrowRight');
assert.equal(inactiveDirectionRelease.activeDirection, 'down', 'Releasing an inactive direction must not change the active direction.');
assert.equal(inactiveDirectionRelease.shouldMoveImmediately, false, 'Releasing an inactive direction must not create an extra movement step.');
assert.equal(getActiveMovementDirection([]), undefined, 'No held key must produce no movement intent.');

assert(!isMoveStepDue(MOVE_INTERVAL_MS - 1, 0), 'The next tile must not be emitted before the movement cadence is due.');
assert(isMoveStepDue(MOVE_INTERVAL_MS, 0), 'A held key must emit the next tile exactly at the movement cadence.');
assert(isMoveStepDue(MOVE_INTERVAL_MS * 2, MOVE_INTERVAL_MS), 'Held movement must continue at a stable one-tile cadence.');

const heldStepTimes = [];
let lastMoveAt = 0; // The initial key press has already moved immediately.
for (let time = 1; time <= 1050; time++) {
  if (!isMoveStepDue(time, lastMoveAt)) continue;
  heldStepTimes.push(time);
  lastMoveAt = time;
}
assert.deepEqual(heldStepTimes, [170, 340, 510, 680, 850, 1020], 'Held walking must use the responsive 170ms middle cadence after the immediate first step.');

console.log('movement input test passed: stable held cadence, latest-key priority, no diagonal intent, and fallback release');
