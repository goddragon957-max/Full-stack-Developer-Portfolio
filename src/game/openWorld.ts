import { FARM_VILLAGE_BUILDING_RECTS, FARM_VILLAGE_PATH_RECTS } from './villageLayout';
import { EXPANDED_VILLAGE_ENABLED, EXPANDED_VILLAGE_MAP, EXPANDED_VILLAGE_SIZE, EXPANDED_VILLAGE_START } from './villageExpansion';
import { normalizeExploredCellsByRegion, revealExploredCellsByRegion, type MinimapCellId } from './minimap';
import {
  MINE_CAVERN_COLLISION_RECTS,
  MINE_CAVERN_ENTRY,
  MINE_CAVERN_MAP_ASSET,
  MINE_CAVERN_REGION_ID,
  isMineCavernBlocked,
} from './mineCavern';
import {
  SEA_ROUTE_COLLISION_RECTS,
  SEA_ROUTE_MAP_ASSET,
  SEA_ROUTE_REGION_ID,
  isRiverCoastDockWalkable,
  isSeaRouteBlocked,
} from './seaRoute';
import { isTerrainMaskBlocked, isWorldWaterCell } from './worldTerrain';
import {
  WORLD_EXIT_BLUEPRINTS,
  WORLD_MAP_REGION_ORDER,
  WORLD_REGION_COORDINATES,
  WORLD_REGION_IDS,
  type WorldEdge,
  type WorldRegionId,
} from './worldComposition';

export type RegionId = WorldRegionId | typeof SEA_ROUTE_REGION_ID | typeof MINE_CAVERN_REGION_ID;
export type WorldDirection = WorldEdge;
export { WORLD_MAP_REGION_ORDER, WORLD_REGION_COORDINATES };

export type WorldPosition = {
  x: number;
  y: number;
  facing: WorldDirection;
};

export type RegionInfo = {
  label: string;
  shortLabel: string;
  description: string;
  mapAsset: string;
  tone: 'farm' | 'forest' | 'coast' | 'mine' | 'sea';
};

export type RegionExit = {
  id: string;
  from: RegionId;
  to: RegionId;
  edge: WorldDirection;
  cells: Array<{ x: number; y: number }>;
  arrival: WorldPosition;
};

export type OpenWorldState = {
  version: 1;
  currentRegion: RegionId;
  discovered: RegionId[];
  fastTravelUnlocked: RegionId[];
  positions: Record<RegionId, WorldPosition>;
  exploredCells: Record<RegionId, MinimapCellId[]>;
  transitionCount: number;
};

export type RegionEntryResult = {
  state: OpenWorldState;
  firstVisit: boolean;
  worldExplorer: boolean;
};

export const OPEN_WORLD_STORAGE_KEY = 'portfolio-open-world-v1';
export const OPEN_WORLD_SAVE_VERSION = 1;
export const WORLD_WIDTH = 32;
export const WORLD_HEIGHT = 22;
export const REGION_TRANSITION_SWAP_MS = 360;

export const LAND_REGION_IDS: WorldRegionId[] = [...WORLD_REGION_IDS];
export const REGION_IDS: RegionId[] = [...LAND_REGION_IDS, SEA_ROUTE_REGION_ID, MINE_CAVERN_REGION_ID];

export function getRegionWorldSize(region: RegionId): { width: number; height: number } {
  return EXPANDED_VILLAGE_ENABLED && region === 'farm-village'
    ? { ...EXPANDED_VILLAGE_SIZE }
    : { width: WORLD_WIDTH, height: WORLD_HEIGHT };
}

export const REGION_INFO: Record<RegionId, RegionInfo> = {
  'farm-village': {
    label: 'Farm Village',
    shortLabel: 'FARM',
    description: '농사, 목장, 주민 의뢰가 이어지는 생활의 중심 마을.',
    mapAsset: EXPANDED_VILLAGE_ENABLED ? EXPANDED_VILLAGE_MAP : '/assets/art-remaster-v1/maps/farm-village.png',
    tone: 'farm',
  },
  'whisper-forest': {
    label: 'Whisper Forest',
    shortLabel: 'FOREST',
    description: '개울과 오래된 다리 사이로 약초와 야생 열매가 자라는 숲.',
    mapAsset: '/assets/art-remaster-v1/maps/whisper-forest.png',
    tone: 'forest',
  },
  'river-coast': {
    label: 'River Coast',
    shortLabel: 'COAST',
    description: '강물이 바다와 만나는 곳. 낮과 밤의 어종이 달라진다.',
    mapAsset: '/assets/art-remaster-v1/maps/river-coast.png',
    tone: 'coast',
  },
  'mine-foothill': {
    label: 'Mine Foothill',
    shortLabel: 'MINE',
    description: '절벽 아래 광석과 희귀 수정이 드러난 조용한 광산 입구.',
    mapAsset: '/assets/art-remaster-v1/maps/mine-foothill.png',
    tone: 'mine',
  },
  'mossbell-sea': {
    label: 'Mossbell Sea',
    shortLabel: 'SEA ROUTE',
    description: '강변 선착장에서 작은 배를 타고 암초와 등대섬 사이를 누비는 항로.',
    mapAsset: SEA_ROUTE_MAP_ASSET,
    tone: 'sea',
  },
  'mossbell-cavern': {
    label: 'Mossbell Cavern',
    shortLabel: 'CAVERN',
    description: '광산 발치 아래로 이어지는 차가운 동굴. 광맥과 낯선 흔적이 깊숙이 이어진다.',
    mapAsset: MINE_CAVERN_MAP_ASSET,
    tone: 'mine',
  },
};

export const WORLD_GRAPH: Record<RegionId, RegionId[]> = Object.fromEntries(
  REGION_IDS.map((region) => [
    region,
    region === SEA_ROUTE_REGION_ID
      ? ['river-coast']
      : region === MINE_CAVERN_REGION_ID
        ? ['mine-foothill']
      : [
        ...WORLD_EXIT_BLUEPRINTS.filter((exit) => exit.region === region).map((exit) => exit.to),
        ...(region === 'river-coast' ? [SEA_ROUTE_REGION_ID] : []),
        ...(region === 'mine-foothill' ? [MINE_CAVERN_REGION_ID] : []),
      ],
  ]),
) as Record<RegionId, RegionId[]>;

const cells = (axis: 'x' | 'y', fixed: number, from: number, to: number) => (
  Array.from({ length: to - from + 1 }, (_, index) => axis === 'x'
    ? { x: fixed, y: from + index }
    : { x: from + index, y: fixed })
);

export const REGION_EXITS: RegionExit[] = WORLD_EXIT_BLUEPRINTS.map((exit) => {
  const { width, height } = getRegionWorldSize(exit.region);
  const horizontal = exit.edge === 'left' || exit.edge === 'right';
  const center = horizontal ? 22 : 33;
  const span = EXPANDED_VILLAGE_ENABLED && exit.region === 'farm-village'
    ? { from: center - 1, to: center + 1 }
    : exit.span;
  const arrival = { ...exit.arrival };
  if (EXPANDED_VILLAGE_ENABLED && exit.to === 'farm-village') {
    const destination = getRegionWorldSize(exit.to);
    arrival.x = horizontal ? (exit.edge === 'right' ? 2 : destination.width - 3) : 33;
    arrival.y = horizontal ? 22 : (exit.edge === 'down' ? 2 : destination.height - 3);
  }
  return {
    id: exit.id,
    from: exit.region,
    to: exit.to,
    edge: exit.edge,
    cells: horizontal
      ? cells('x', exit.edge === 'left' ? 0 : width - 1, span.from, span.to)
      : cells('y', exit.edge === 'up' ? 0 : height - 1, span.from, span.to),
    arrival,
  };
});

export const FAST_TRAVEL_POSTS: Partial<Record<RegionId, { x: number; y: number }>> = {
  'farm-village': EXPANDED_VILLAGE_ENABLED ? { x: 37, y: 25 } : { x: 16, y: 8 },
  'whisper-forest': { x: 8, y: 8 },
  // One tile south of the old spot, which sat in the river itself: this puts the
  // post on the grass beside the road descending from the bridge, and keeps its
  // derived arrival (14,14) on that road.
  'river-coast': { x: 15, y: 14 },
  'mine-foothill': { x: 15, y: 14 },
};

export const FAST_TRAVEL_ARRIVALS: Record<WorldRegionId, WorldPosition> = Object.fromEntries(
  LAND_REGION_IDS.map((region) => {
    const post = FAST_TRAVEL_POSTS[region]!;
    return [region, { x: Math.max(1, post.x - 1), y: post.y, facing: 'right' as const }];
  }),
) as Record<WorldRegionId, WorldPosition>;

// Terrain collision now lives entirely in REGION_TERRAIN_MASKS (regenerate with
// scripts/build-terrain-masks.mjs). What stays here is collision that is *not*
// terrain: building footprints, which derive from villageLayout so buildings can
// be moved, and the sea route's reef rects.
export const REGION_COLLISION_RECTS: Record<RegionId, Array<{ x: number; y: number; w: number; h: number }>> = {
  'farm-village': [...FARM_VILLAGE_BUILDING_RECTS],
  'whisper-forest': [],
  'river-coast': [],
  'mine-foothill': [],
  'mossbell-sea': [...SEA_ROUTE_COLLISION_RECTS],
  'mossbell-cavern': [...MINE_CAVERN_COLLISION_RECTS],
};

function seedExploredCells(
  positions: Record<RegionId, WorldPosition>,
  discovered: readonly RegionId[],
  value?: unknown,
) {
  const normalized = Object.fromEntries(REGION_IDS.map((region) => [
    region,
    normalizeExploredCellsByRegion(value, { regionIds: [region], ...getRegionWorldSize(region) })[region],
  ])) as Record<RegionId, MinimapCellId[]>;
  return discovered.reduce((exploredCells, region) => (
    exploredCells[region].length > 0
      ? exploredCells
      : revealExploredCellsByRegion(exploredCells, region, positions[region], getRegionWorldSize(region))
  ), normalized);
}

export function createInitialOpenWorldState(): OpenWorldState {
  const positions: Record<RegionId, WorldPosition> = {
    'farm-village': EXPANDED_VILLAGE_ENABLED ? { ...EXPANDED_VILLAGE_START } : { x: 2, y: 7, facing: 'left' },
    'whisper-forest': { x: 29, y: 8, facing: 'left' },
    'river-coast': { x: 13, y: 19, facing: 'up' },
    'mine-foothill': { x: 2, y: 14, facing: 'right' },
    'mossbell-sea': { x: 7, y: 17, facing: 'right' },
    'mossbell-cavern': { ...MINE_CAVERN_ENTRY.position },
  };
  return {
    version: OPEN_WORLD_SAVE_VERSION,
    currentRegion: 'farm-village',
    discovered: ['farm-village'],
    fastTravelUnlocked: ['farm-village'],
    positions,
    exploredCells: seedExploredCells(positions, ['farm-village']),
    transitionCount: 0,
  };
}

function isRegionId(value: unknown): value is RegionId {
  return typeof value === 'string' && REGION_IDS.includes(value as RegionId);
}

function normalizePosition(region: RegionId, value: unknown, fallback: WorldPosition): WorldPosition {
  if (!value || typeof value !== 'object') return fallback;
  const { width, height } = getRegionWorldSize(region);
  const position = value as Partial<WorldPosition>;
  const candidateX = Number(position.x);
  const candidateY = Number(position.y);
  const facing = ['up', 'down', 'left', 'right'].includes(String(position.facing))
    ? position.facing as WorldDirection
    : fallback.facing;
  return getSafeRegionPosition(region, {
    x: Math.max(2, Math.min(width - 3, Number.isFinite(candidateX) ? Math.floor(candidateX) : fallback.x)),
    y: Math.max(2, Math.min(height - 3, Number.isFinite(candidateY) ? Math.floor(candidateY) : fallback.y)),
    facing,
  }, fallback);
}

export function normalizeOpenWorldState(value: unknown): OpenWorldState {
  const initial = createInitialOpenWorldState();
  if (!value || typeof value !== 'object') return initial;
  const candidate = value as Partial<OpenWorldState>;
  if (candidate.version !== OPEN_WORLD_SAVE_VERSION) return initial;
  const currentRegion = isRegionId(candidate.currentRegion) ? candidate.currentRegion : initial.currentRegion;
  const discovered = REGION_IDS.filter((region) => candidate.discovered?.includes(region));
  if (!discovered.includes('farm-village')) discovered.unshift('farm-village');
  if (!discovered.includes(currentRegion)) discovered.push(currentRegion);
  const fastTravelUnlocked = REGION_IDS.filter((region) => candidate.fastTravelUnlocked?.includes(region) && discovered.includes(region));
  if (!fastTravelUnlocked.includes('farm-village')) fastTravelUnlocked.unshift('farm-village');
  const positionCandidate = candidate.positions && typeof candidate.positions === 'object' ? candidate.positions : {};
  const positions = Object.fromEntries(REGION_IDS.map((region) => [
    region,
    normalizePosition(region, (positionCandidate as Partial<Record<RegionId, WorldPosition>>)[region], initial.positions[region]),
  ])) as Record<RegionId, WorldPosition>;
  const exploredCells = seedExploredCells(positions, discovered, candidate.exploredCells);
  return {
    version: OPEN_WORLD_SAVE_VERSION,
    currentRegion,
    discovered,
    fastTravelUnlocked,
    positions,
    exploredCells,
    transitionCount: Math.max(0, Math.floor(Number(candidate.transitionCount) || 0)),
  };
}

export function loadOpenWorldState(): OpenWorldState {
  if (typeof window === 'undefined') return createInitialOpenWorldState();
  try {
    const saved = window.localStorage.getItem(OPEN_WORLD_STORAGE_KEY);
    return saved ? normalizeOpenWorldState(JSON.parse(saved)) : createInitialOpenWorldState();
  } catch {
    return createInitialOpenWorldState();
  }
}

export function persistOpenWorldState(state: OpenWorldState) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(OPEN_WORLD_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Keep the current exploration session playable when storage is unavailable.
  }
}

export function getRegionExit(region: RegionId, position: { x: number; y: number }, direction: WorldDirection) {
  const { width, height } = getRegionWorldSize(region);
  // The expanded map has a two-cell blocked border; depart from its clear approach.
  const edgeInset = EXPANDED_VILLAGE_ENABLED && region === 'farm-village' ? 2 : 1;
  const nearEdge = direction === 'left'
    ? position.x <= edgeInset
    : direction === 'right'
      ? position.x >= width - 1 - edgeInset
      : direction === 'up'
        ? position.y <= edgeInset
        : position.y >= height - 1 - edgeInset;
  if (!nearEdge) return null;
  return REGION_EXITS.find((exit) => exit.from === region
    && exit.edge === direction
    && exit.cells.some((cell) => direction === 'left' || direction === 'right'
      ? cell.y === position.y
      : cell.x === position.x)) ?? null;
}

export function enterRegion(state: OpenWorldState, exit: RegionExit): RegionEntryResult {
  const firstVisit = !state.discovered.includes(exit.to);
  const discovered = firstVisit ? [...state.discovered, exit.to] : state.discovered;
  const fastTravelUnlocked = state.fastTravelUnlocked.includes(exit.to)
    ? state.fastTravelUnlocked
    : [...state.fastTravelUnlocked, exit.to];
  const arrival = getSafeRegionPosition(exit.to, exit.arrival);
  const nextState: OpenWorldState = {
    ...state,
    currentRegion: exit.to,
    discovered,
    fastTravelUnlocked,
    positions: { ...state.positions, [exit.to]: arrival },
    exploredCells: revealExploredCellsByRegion(state.exploredCells, exit.to, arrival, getRegionWorldSize(exit.to)),
    transitionCount: state.transitionCount + 1,
  };
  return { state: nextState, firstVisit, worldExplorer: firstVisit && LAND_REGION_IDS.every((region) => discovered.includes(region)) };
}

export function enterSpecialRegion(state: OpenWorldState, region: RegionId, arrival: WorldPosition): RegionEntryResult {
  const firstVisit = !state.discovered.includes(region);
  const discovered = firstVisit ? [...state.discovered, region] : state.discovered;
  const safeArrival = getSafeRegionPosition(region, arrival);
  const nextState: OpenWorldState = {
    ...state,
    currentRegion: region,
    discovered,
    positions: { ...state.positions, [region]: safeArrival },
    exploredCells: revealExploredCellsByRegion(state.exploredCells, region, safeArrival, getRegionWorldSize(region)),
    transitionCount: state.transitionCount + 1,
  };
  return { state: nextState, firstVisit, worldExplorer: false };
}

export function rememberRegionPosition(state: OpenWorldState, position: WorldPosition): OpenWorldState {
  const previous = state.positions[state.currentRegion];
  const nextPosition = getSafeRegionPosition(state.currentRegion, position, previous);
  const exploredCells = revealExploredCellsByRegion(state.exploredCells, state.currentRegion, nextPosition, getRegionWorldSize(state.currentRegion));
  if (
    previous.x === nextPosition.x
    && previous.y === nextPosition.y
    && previous.facing === nextPosition.facing
    && exploredCells[state.currentRegion].length === state.exploredCells[state.currentRegion].length
  ) return state;
  return { ...state, positions: { ...state.positions, [state.currentRegion]: nextPosition }, exploredCells };
}

export function fastTravelTo(state: OpenWorldState, region: RegionId): OpenWorldState {
  if (!state.fastTravelUnlocked.includes(region) || region === SEA_ROUTE_REGION_ID || region === MINE_CAVERN_REGION_ID) return state;
  const arrival = getSafeRegionPosition(region, FAST_TRAVEL_ARRIVALS[region]);
  return {
    ...state,
    currentRegion: region,
    positions: { ...state.positions, [region]: arrival },
    exploredCells: revealExploredCellsByRegion<RegionId>(state.exploredCells, region, arrival, getRegionWorldSize(region)),
    transitionCount: state.transitionCount + 1,
  };
}

export function isRegionBlocked(region: RegionId, x: number, y: number) {
  if (region === SEA_ROUTE_REGION_ID) return isSeaRouteBlocked(x, y);
  if (region === MINE_CAVERN_REGION_ID) return isMineCavernBlocked(x, y);
  if (region === 'river-coast' && isRiverCoastDockWalkable(x, y)) return false;
  return isWorldWaterCell(region, x, y)
    || isTerrainMaskBlocked(region, x, y)
    || REGION_COLLISION_RECTS[region].some((rect) => (
      x >= rect.x && x < rect.x + rect.w && y >= rect.y && y < rect.y + rect.h
    ));
}

export function isFarmVillageTillableTerrain(x: number, y: number) {
  if (!Number.isInteger(x) || !Number.isInteger(y)) return false;
  // The old scenery rects (map borders) were also listed here, but every one of
  // their cells is blocked terrain, so the guard above already rejects them.
  if (isRegionBlocked('farm-village', x, y)) return false;
  return !FARM_VILLAGE_PATH_RECTS.some((rect) => (
    x >= rect.x && x < rect.x + rect.w && y >= rect.y && y < rect.y + rect.h
  ));
}

export function getSafeRegionPosition(region: RegionId, position: WorldPosition, fallback = createInitialOpenWorldState().positions[region]): WorldPosition {
  const { width, height } = getRegionWorldSize(region);
  const origin = {
    x: Math.max(2, Math.min(width - 3, Math.floor(position.x))),
    y: Math.max(2, Math.min(height - 3, Math.floor(position.y))),
    facing: position.facing,
  };
  if (!isRegionBlocked(region, origin.x, origin.y)) return origin;

  const maxRadius = width + height;
  for (let radius = 1; radius <= maxRadius; radius += 1) {
    for (let offsetX = -radius; offsetX <= radius; offsetX += 1) {
      const offsetY = radius - Math.abs(offsetX);
      for (const sign of offsetY === 0 ? [1] : [-1, 1]) {
        const x = origin.x + offsetX;
        const y = origin.y + offsetY * sign;
        if (x < 2 || x > width - 3 || y < 2 || y > height - 3) continue;
        if (!isRegionBlocked(region, x, y)) return { x, y, facing: origin.facing };
      }
    }
  }
  return { ...fallback };
}

export function isNearFastTravelPost(region: RegionId, position: { x: number; y: number }, range = 1.8) {
  const post = FAST_TRAVEL_POSTS[region];
  if (!post) return false;
  return Math.hypot(position.x - post.x, position.y - post.y) <= range;
}
