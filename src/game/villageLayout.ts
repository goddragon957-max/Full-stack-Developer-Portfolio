import type { NpcPatrolRoute } from './npcMotion';
import { EXPANDED_VILLAGE_ENABLED, EXPANDED_VILLAGE_PLAN } from './villageExpansion';

export type VillageGridRect = {
  x: number;
  y: number;
  w: number;
  h: number;
};

export type VillageNpcId = 'villageKeeper' | 'farmer-hana' | 'rancher-jun';
export type VillagePhase = 'dawn' | 'day' | 'sunset' | 'night';

const artQuery = new URLSearchParams(typeof window === 'undefined' ? '' : window.location?.search);
export const VILLAGE_ART_MODE = artQuery.get('village');
export const USE_CODE_BARN = artQuery.get('barn') === 'code';

const ORIGINAL_VILLAGE_BUILDING_LAYOUT = {
  // Northern doors share the y=7 frontage. The narrower shop keeps its original
  // 160:128 aspect ratio and clears the round plaza's painted western edge.
  farmhouse: { x: 2, y: 3, w: 4, h: 4 },
  workshop: { x: 6, y: 3.8, w: 4, h: 3.2 },
  hanaCottage: { x: 16, y: 3, w: 4, h: 4 },
  market: { x: 20, y: 3, w: 4, h: 4 },
  // The former southwest site overlapped trees baked into the map. This open
  // pasture site leaves a one-tile entrance lane above the existing ranch fence.
  barn: { x: 6, y: 9, w: 4, h: 4 },
  junCottage: { x: 1, y: 10, w: 4, h: 4 },
} as const satisfies Record<string, VillageGridRect>;

export const VILLAGE_BUILDING_LAYOUT: Record<keyof typeof ORIGINAL_VILLAGE_BUILDING_LAYOUT, VillageGridRect> = EXPANDED_VILLAGE_ENABLED
  ? Object.fromEntries(Object.entries(ORIGINAL_VILLAGE_BUILDING_LAYOUT).map(([id, fallback]) => {
    const building = EXPANDED_VILLAGE_PLAN.buildings.find(b => b.id === id);
    return [id, building ? {x:building.x,y:building.y,w:building.w,h:building.h} : fallback];
  })) as Record<keyof typeof ORIGINAL_VILLAGE_BUILDING_LAYOUT, VillageGridRect>
  : ORIGINAL_VILLAGE_BUILDING_LAYOUT;

const ORIGINAL_VILLAGE_PROP_LAYOUT = {
  // The grass east of the market leaves the painted banks clear. Read the
  // notices from the main street immediately south of the posts.
  board: { x: 26, y: 5, w: 2, h: 2 },
  // Moved off (5,6): once the farmhouse shifted down to y3-6 that cell fell
  // inside its footprint. (1,6) keeps the mailbox at the plot corner, beside the
  // farmhouse and just above the avenue without standing on the road.
  mailbox: { x: 1, y: 6, w: 1, h: 1 },
  oldBell: { x: 12, y: 5, w: 2, h: 2 },
  // Keep the cottage doorway at (3,14) clear; the old box covered its exit mat.
  shippingBox: { x: 3, y: 15, w: 2, h: 2 },
  // Hana's starter crops sit on the painted tilled field east of the pond road.
  cropPatch: { x: 19, y: 15, w: 5, h: 2 },
} as const satisfies Record<string, VillageGridRect>;

export const VILLAGE_PROP_LAYOUT = EXPANDED_VILLAGE_ENABLED ? {
  board: {x:38,y:24,w:2,h:2}, mailbox: {x:8,y:11,w:1,h:1},
  oldBell: {x:33,y:17,w:3,h:2}, shippingBox: {x:6,y:29,w:2,h:2},
  cropPatch: {x:24,y:34,w:4,h:3},
} : ORIGINAL_VILLAGE_PROP_LAYOUT;

export const FARM_VILLAGE_BUILDING_RECTS: VillageGridRect[] = Object.values(VILLAGE_BUILDING_LAYOUT)
  .map((rect) => ({ ...rect }));

export function usesIllustratedFootprints(artMode: string | null) {
  return !EXPANDED_VILLAGE_ENABLED && artMode !== 'code' && artMode !== 'frontage';
}

export function getVillageResidentWalkingBounds(artMode: string | null, resident: VillageGridRect & { id: string }): VillageGridRect {
  if (!usesIllustratedFootprints(artMode)
    || (resident.id !== 'villageKeeper' && resident.id !== 'farmerHana' && resident.id !== 'rancherJun')) return resident;
  // Their shared 48×64 sprite is centered on a 32px column, with soles on pixel 62.
  return { x: Math.floor(resident.x + 0.5), y: Math.floor(resident.y + 62 / 32), w: 1, h: 1 };
}

export function getVillageBuildingCollisionRects(artMode: string | null, codeBarn: boolean): VillageGridRect[] {
  if (!usesIllustratedFootprints(artMode)) return FARM_VILLAGE_BUILDING_RECTS;
  return Object.entries(VILLAGE_BUILDING_LAYOUT).flatMap(([id, rect]) => {
    const nextRow = Math.ceil(rect.y) + 1;
    const lower = { ...rect, y: nextRow, h: rect.y + rect.h - nextRow };
    // The illustrated counter is bottom-aligned and one tile shorter than its frame.
    if (id === 'market') return [lower];
    // Just the transparent roof corners are walkable. The remaining roof and walls stay solid.
    if (id === 'barn' && !codeBarn) return [lower, { ...rect, x: rect.x + 1, w: rect.w - 2, h: 1 }];
    if (id === 'workshop') return [{ ...rect, w: rect.w - 1 }, { ...lower, x: rect.x + rect.w - 1, w: 1 }];
    return [rect];
  });
}

// On the expanded preview props are handled by its entity pass, as before.
export const VILLAGE_FIXED_PROPS: Readonly<Record<string, VillageGridRect>> = EXPANDED_VILLAGE_ENABLED ? {} : {
  board: VILLAGE_PROP_LAYOUT.board,
  oldBell: VILLAGE_PROP_LAYOUT.oldBell,
  shippingBox: VILLAGE_PROP_LAYOUT.shippingBox,
  mailbox: VILLAGE_PROP_LAYOUT.mailbox,
};

export function getVillageFixedPropCollisionRects(artMode: string | null): VillageGridRect[] {
  return Object.entries(VILLAGE_FIXED_PROPS).map(([id, rect]) => {
    // The board and bell stand on posts and the cart on wheels. Their
    // upper pictures overhang the row behind them; each base occupies the last row.
    if (usesIllustratedFootprints(artMode) && (id === 'board' || id === 'oldBell' || id === 'shippingBox')) {
      return { ...rect, y: rect.y + rect.h - 1, h: 1 };
    }
    return rect;
  });
}

const forestFootpath = { x: 29, y: 2, w: 1, h: 1 };

export function isVillageForestFootpath(x: number, y: number) {
  return !EXPANDED_VILLAGE_ENABLED && x === forestFootpath.x && y === forestFootpath.y;
}

// Restored positions must respect the same fixed obstacles as live movement.
// The crop patch is walkable and fences and residents come from the game state.
export const FARM_VILLAGE_COLLISION_RECTS: VillageGridRect[] = [
  ...getVillageBuildingCollisionRects(VILLAGE_ART_MODE, USE_CODE_BARN),
  ...getVillageFixedPropCollisionRects(VILLAGE_ART_MODE),
  // The illustrated map has open grass here. The alternate maps retain their forest edge.
  ...(!EXPANDED_VILLAGE_ENABLED && !usesIllustratedFootprints(VILLAGE_ART_MODE) ? [forestFootpath] : []),
];

export const FARM_VILLAGE_PATH_RECTS: VillageGridRect[] = EXPANDED_VILLAGE_ENABLED
  ? [EXPANDED_VILLAGE_PLAN.plaza, ...EXPANDED_VILLAGE_PLAN.roads, ...EXPANDED_VILLAGE_PLAN.yards]
  : [
  { x: 11, y: 0, w: 3, h: 9 },
  { x: 0, y: 7, w: 12, h: 3 },
  { x: 10, y: 7, w: 7, h: 5 },
  { x: 16, y: 8, w: 16, h: 3 },
  { x: 18, y: 10, w: 2, h: 12 },
  { x: 19, y: 13, w: 13, h: 2 },
  { x: 19, y: 18, w: 13, h: 2 },
];

// Passages remain clear of planted beds, including ground behind a sign or cart.
export const FARM_VILLAGE_NO_TILL_RECTS = [
  ...FARM_VILLAGE_PATH_RECTS, ...FARM_VILLAGE_BUILDING_RECTS, ...Object.values(VILLAGE_FIXED_PROPS),
  ...(!EXPANDED_VILLAGE_ENABLED ? [forestFootpath] : []),
];

const ORIGINAL_VILLAGE_NPC_PATROLS: Record<VillageNpcId, Record<VillagePhase, NpcPatrolRoute>> = {
  villageKeeper: {
    dawn: { start: { x: 14, y: 8 }, end: { x: 15, y: 8 }, idleFacing: 'down', tickOffset: 4 },
    day: { start: { x: 14, y: 9 }, end: { x: 15, y: 9 }, idleFacing: 'down', tickOffset: 4 },
    sunset: { start: { x: 11, y: 11 }, end: { x: 11, y: 10 }, idleFacing: 'left', tickOffset: 4 },
    night: { start: { x: 11, y: 7 }, end: { x: 12, y: 7 }, idleFacing: 'up', tickOffset: 4 },
  },
  'farmer-hana': {
    dawn: { start: { x: 21, y: 12 }, end: { x: 22, y: 12 }, idleFacing: 'down' },
    day: { start: { x: 25, y: 12 }, end: { x: 26, y: 12 }, idleFacing: 'down' },
    sunset: { start: { x: 23, y: 17 }, end: { x: 24, y: 17 }, idleFacing: 'up' },
    night: { start: { x: 17, y: 7 }, end: { x: 18, y: 7 }, idleFacing: 'up' },
  },
  'rancher-jun': {
    dawn: { start: { x: 11, y: 12 }, end: { x: 11, y: 13 }, idleFacing: 'right', tickOffset: 8 },
    // Center the 1.5-tile PNG body between the east fence and pond at x12.
    day: { start: { x: 10.5, y: 15 }, end: { x: 10.5, y: 16 }, idleFacing: 'left', tickOffset: 8 },
    sunset: { start: { x: 10.5, y: 16 }, end: { x: 10.5, y: 17 }, idleFacing: 'left', tickOffset: 8 },
    night: { start: { x: 1.75, y: 14 }, end: { x: 1, y: 14 }, idleFacing: 'up', tickOffset: 8 },
  },
};

export const VILLAGE_NPC_PATROLS: Record<VillageNpcId, Record<VillagePhase, NpcPatrolRoute>> = EXPANDED_VILLAGE_ENABLED ? {
  villageKeeper: {
    dawn:{start:{x:29,y:18},end:{x:31,y:18},idleFacing:'down'},
    day:{start:{x:29,y:19},end:{x:31,y:19},idleFacing:'down'},
    sunset:{start:{x:29,y:21},end:{x:31,y:21},idleFacing:'up'},
    night:{start:{x:29,y:19},end:{x:30,y:19},idleFacing:'down'},
  },
  'farmer-hana': {
    dawn:{start:{x:21,y:10.5},end:{x:23,y:10.5},idleFacing:'down'},
    day:{start:{x:21,y:25.5},end:{x:23,y:25.5},idleFacing:'down'},
    sunset:{start:{x:20,y:37},end:{x:22,y:37},idleFacing:'up'},
    night:{start:{x:21,y:10.5},end:{x:23,y:10.5},idleFacing:'down'},
  },
  'rancher-jun': {
    dawn:{start:{x:12,y:31},end:{x:13,y:31},idleFacing:'left'},
    day:{start:{x:14.5,y:35.5},end:{x:14.5,y:37},idleFacing:'left'},
    sunset:{start:{x:14.5,y:37},end:{x:14.5,y:38},idleFacing:'left'},
    night:{start:{x:10,y:19},end:{x:11,y:19},idleFacing:'up'},
  },
} : ORIGINAL_VILLAGE_NPC_PATROLS;
