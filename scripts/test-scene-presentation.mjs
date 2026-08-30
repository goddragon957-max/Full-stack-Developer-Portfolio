import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  advanceInteriorTransition,
  createInteriorTransition,
  getAmbientSpritePresentation,
  INTERIOR_TRANSITION_SWAP_MS,
} from '../src/game/scenePresentation.ts';

const enteringShop = createInteriorTransition(42, 'shop', 'enter');
assert.deepEqual(enteringShop, {
  id: 42,
  interiorId: 'shop',
  direction: 'enter',
  phase: 'out',
});
assert.deepEqual(advanceInteriorTransition(enteringShop), {
  ...enteringShop,
  phase: 'in',
});
assert.equal(advanceInteriorTransition({ ...enteringShop, phase: 'in' }), null);
assert.equal(INTERIOR_TRANSITION_SWAP_MS, 280);

const game = readFileSync('src/components/MossbellFarmGame.tsx', 'utf8');
const styles = readFileSync('src/styles.css', 'utf8');
assert(game.includes('createInteriorTransition'), 'The game shell must use the shared interior transition state');
assert(game.includes('advanceInteriorTransition'), 'Interior swaps must advance through out and in phases');
assert(game.includes('data-interior-transition='), 'Browser diagnostics must expose the active interior transition');
assert(game.includes('getAmbientSpritePresentation'), 'The Phaser snapshot must use deterministic ambient presentation frames');
assert(styles.includes('.interior-transition-overlay'), 'Interior transitions need a distinct pixel treatment');
assert(styles.includes('.interior-transition-overlay.phase-out') && styles.includes('animation-duration: .28s'),
  'Interior transition CSS must match the 280ms state swap');

assert.deepEqual(getAmbientSpritePresentation('smoke', 0), { offsetX: 0, offsetY: 2, alpha: 0.38 });
assert.deepEqual(getAmbientSpritePresentation('smoke', 1), { offsetX: 1, offsetY: 0, alpha: 0.68 });
assert.deepEqual(getAmbientSpritePresentation('smoke', 2), { offsetX: -1, offsetY: -2, alpha: 0.48 });
assert.deepEqual(getAmbientSpritePresentation('smoke', 3), getAmbientSpritePresentation('smoke', 0));
assert.deepEqual(getAmbientSpritePresentation('smoke', 0, 1), getAmbientSpritePresentation('smoke', 1, 0));

for (const kind of ['water', 'smoke', 'crystal', 'window', 'flora']) {
  const frames = Array.from({ length: 6 }, (_, tick) => getAmbientSpritePresentation(kind, tick, 1));
  for (const frame of frames) {
    assert(Number.isInteger(frame.offsetX) && Number.isInteger(frame.offsetY), kind + ' motion must stay pixel-aligned');
    assert(Math.abs(frame.offsetX) <= 2 && Math.abs(frame.offsetY) <= 2, kind + ' motion must remain restrained');
    assert(frame.alpha >= 0.35 && frame.alpha <= 1, kind + ' alpha must remain readable without flashing');
  }
}

console.log('scene presentation test passed: staged interior fades and deterministic restrained ambient motion');
