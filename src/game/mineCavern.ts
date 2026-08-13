export const MINE_CAVERN_REGION_ID = 'mossbell-cavern' as const;
export const MINE_CAVERN_MAP_ASSET = '/assets/mine-cavern-v1/maps/mossbell-cavern.png';

export const MINE_FOOTHILL_CAVERN_TRIGGER = {
  x: 17,
  y: 6,
  w: 2,
  h: 2,
  range: 2.8,
} as const;

export const MINE_CAVERN_RETURN_TRIGGER = {
  x: 2,
  y: 16,
  w: 2,
  h: 2,
  range: 2.5,
} as const;

export const MINE_CAVERN_RETURN_APPROACH = { x: 5, y: 17 } as const;

export const MINE_CAVERN_ENTRY = {
  region: MINE_CAVERN_REGION_ID,
  position: { x: 4, y: 17, facing: 'right' as const },
} as const;

export const MINE_CAVERN_RETURN = {
  region: 'mine-foothill' as const,
  position: { x: 18, y: 9, facing: 'down' as const },
} as const;

export const MINE_CAVERN_COLLISION_RECTS = [
  { x: 8, y: 4, w: 5, h: 5, id: 'west-column' },
  { x: 16, y: 3, w: 10, h: 4, id: 'north-ridge' },
  { x: 12, y: 11, w: 4, h: 5, id: 'central-pillar' },
  { x: 20, y: 14, w: 6, h: 4, id: 'lower-east-wall' },
] as const;

export function isMineCavernBlocked(x: number, y: number) {
  if (x < 1 || x > 30 || y < 1 || y > 20) return true;
  return MINE_CAVERN_COLLISION_RECTS.some((rect) => (
    x >= rect.x && x < rect.x + rect.w && y >= rect.y && y < rect.y + rect.h
  ));
}
