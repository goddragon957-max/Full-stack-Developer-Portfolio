import type { InteriorId } from './interiorWorld';
import type { ExpandedInteriorId } from './expandedInteriors';

export const INTERIOR_TRANSITION_SWAP_MS = 280;

export type AnyInteriorTransitionId = InteriorId | ExpandedInteriorId;

export type InteriorTransitionState = {
  id: number;
  interiorId: AnyInteriorTransitionId;
  direction: 'enter' | 'leave';
  phase: 'out' | 'in';
};

export type AmbientSpriteKind = 'water' | 'smoke' | 'crystal' | 'window' | 'flora';

export type AmbientSpritePresentation = {
  offsetX: number;
  offsetY: number;
  alpha: number;
};

const AMBIENT_PRESENTATION_FRAMES: Record<AmbientSpriteKind, AmbientSpritePresentation[]> = {
  water: [
    { offsetX: 0, offsetY: 0, alpha: 0.44 },
    { offsetX: 1, offsetY: 0, alpha: 0.7 },
    { offsetX: 0, offsetY: 1, alpha: 0.54 },
  ],
  smoke: [
    { offsetX: 0, offsetY: 2, alpha: 0.38 },
    { offsetX: 1, offsetY: 0, alpha: 0.68 },
    { offsetX: -1, offsetY: -2, alpha: 0.48 },
  ],
  crystal: [
    { offsetX: 0, offsetY: 0, alpha: 0.72 },
    { offsetX: 0, offsetY: -1, alpha: 1 },
    { offsetX: 0, offsetY: 0, alpha: 0.82 },
  ],
  window: [
    { offsetX: 0, offsetY: 0, alpha: 0.7 },
    { offsetX: 0, offsetY: 0, alpha: 0.9 },
    { offsetX: 0, offsetY: 0, alpha: 0.78 },
  ],
  flora: [
    { offsetX: -1, offsetY: 0, alpha: 0.9 },
    { offsetX: 0, offsetY: -1, alpha: 1 },
    { offsetX: 1, offsetY: 0, alpha: 0.9 },
  ],
};

export function createInteriorTransition(
  id: number,
  interiorId: AnyInteriorTransitionId,
  direction: InteriorTransitionState['direction'],
): InteriorTransitionState {
  return { id, interiorId, direction, phase: 'out' };
}

export function advanceInteriorTransition(
  transition: InteriorTransitionState,
): InteriorTransitionState | null {
  return transition.phase === 'out' ? { ...transition, phase: 'in' } : null;
}

export function getAmbientSpritePresentation(
  kind: AmbientSpriteKind,
  tick: number,
  stagger = 0,
): AmbientSpritePresentation {
  const frames = AMBIENT_PRESENTATION_FRAMES[kind];
  const frame = ((Math.trunc(tick) + Math.trunc(stagger)) % frames.length + frames.length) % frames.length;
  return frames[frame];
}
