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
  // Moved off (16,12): its bottom-left cell (16,13) was a pond water tile, so the
  // board stood in the shallows. (13,12) is the nearest 2x2 patch with all four
  // cells on solid ground that still clears the road rects.
  board: { x: 13, y: 12, w: 2, h: 2 },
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
    sunset: { start: { x: 11, y: 18 }, end: { x: 12, y: 18 }, idleFacing: 'left', tickOffset: 8 },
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
