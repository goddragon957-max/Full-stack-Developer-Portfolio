import type { RegionId } from './openWorld';

export type HuntingWildlifeId = 'forest-hare' | 'crystal-beetle';
export type HuntingTrackId = 'forest-hare-track' | 'crystal-beetle-track';
export type HuntingRewardId = 'soft-hide' | 'field-ration' | 'beetle-shell' | 'glimmer-core';

export type HuntingTrackDefinition = {
  id: HuntingTrackId;
  wildlifeId: HuntingWildlifeId;
  region: Extract<RegionId, 'whisper-forest' | 'mossbell-cavern'>;
  rewardId: HuntingRewardId;
  position: HuntingPoint;
  encounter: HuntingPoint;
};

export type HuntingPoint = {
  x: number;
  y: number;
};

export type HuntingWildlifeInfo = {
  label: string;
  description: string;
  asset: string;
};

export type HuntingRewardInfo = {
  label: string;
  description: string;
  asset: string;
};

export type ActiveHuntingTrail = {
  trackId: HuntingTrackId;
  wildlifeId: HuntingWildlifeId;
  region: Extract<RegionId, 'whisper-forest' | 'mossbell-cavern'>;
};

export type HuntingState = {
  version: 1;
  day: number;
  journal: HuntingWildlifeId[];
  inventory: Record<HuntingRewardId, number>;
  inspectedTrackIds: HuntingTrackId[];
  completedTrackIds: HuntingTrackId[];
  activeTrail: ActiveHuntingTrail | null;
};

export type HuntingInspectResult = {
  outcome: 'inspected' | 'missing-track' | 'already-resolved';
  state: HuntingState;
  trackId: HuntingTrackId | null;
  wildlifeId: HuntingWildlifeId | null;
};

export type HuntingResolveResult = {
  outcome: 'captured' | 'missing-encounter';
  state: HuntingState;
  rewardId: HuntingRewardId | null;
  wildlifeId: HuntingWildlifeId | null;
};

export const HUNTING_STORAGE_KEY = 'portfolio-hunting-loop-v1';
export const HUNTING_SAVE_VERSION = 1;

export const HUNTING_TRACKS: HuntingTrackDefinition[] = [
  {
    id: 'forest-hare-track',
    wildlifeId: 'forest-hare',
    region: 'whisper-forest',
    rewardId: 'soft-hide',
    position: { x: 7, y: 8 },
    encounter: { x: 10, y: 8 },
  },
  {
    id: 'crystal-beetle-track',
    wildlifeId: 'crystal-beetle',
    region: 'mossbell-cavern',
    rewardId: 'glimmer-core',
    position: { x: 10, y: 9 },
    encounter: { x: 14, y: 9 },
  },
];

export const HUNTING_WILDLIFE_INFO: Record<HuntingWildlifeId, HuntingWildlifeInfo> = {
  'forest-hare': {
    label: '숲 토끼',
    description: '나뭇잎 사이를 조용히 지나간 작은 토끼. 가까이 가면 풀숲으로 돌아간다.',
    asset: '/assets/hunting-v1/sprites/forest-hare.png',
  },
  'crystal-beetle': {
    label: '수정 딱정벌레',
    description: '동굴 수정의 미세한 빛을 따라 움직이는 온순한 곤충.',
    asset: '/assets/hunting-v1/sprites/crystal-beetle.png',
  },
};

export const HUNTING_REWARD_INFO: Record<HuntingRewardId, HuntingRewardInfo> = {
  'soft-hide': {
    label: '부드러운 털갈이 흔적',
    description: '숲 토끼가 남긴 가벼운 털갈이 흔적. 관찰 기록에 보관된다.',
    asset: HUNTING_WILDLIFE_INFO['forest-hare'].asset,
  },
  'field-ration': {
    label: '들판 간식',
    description: '긴 산책 뒤에 챙긴 작은 들판 간식.',
    asset: HUNTING_WILDLIFE_INFO['forest-hare'].asset,
  },
  'beetle-shell': {
    label: '빈 수정 껍질',
    description: '수정 딱정벌레가 남긴 빈 껍질 조각.',
    asset: HUNTING_WILDLIFE_INFO['crystal-beetle'].asset,
  },
  'glimmer-core': {
    label: '은은한 수정 핵',
    description: '수정 딱정벌레를 관찰한 뒤 발견한 작은 빛의 핵.',
    asset: HUNTING_WILDLIFE_INFO['crystal-beetle'].asset,
  },
};

export const HUNTING_TRACK_IDS: HuntingTrackId[] = HUNTING_TRACKS.map((track) => track.id);
export const HUNTING_WILDLIFE_IDS: HuntingWildlifeId[] = HUNTING_TRACKS.map((track) => track.wildlifeId);
export const HUNTING_REWARD_IDS: HuntingRewardId[] = ['soft-hide', 'field-ration', 'beetle-shell', 'glimmer-core'];

function isTrackId(value: unknown): value is HuntingTrackId {
  return typeof value === 'string' && HUNTING_TRACK_IDS.includes(value as HuntingTrackId);
}

function isWildlifeId(value: unknown): value is HuntingWildlifeId {
  return typeof value === 'string' && HUNTING_WILDLIFE_IDS.includes(value as HuntingWildlifeId);
}

function isRewardId(value: unknown): value is HuntingRewardId {
  return typeof value === 'string' && HUNTING_REWARD_IDS.includes(value as HuntingRewardId);
}

function isTrackRegion(value: unknown): value is Extract<RegionId, 'whisper-forest' | 'mossbell-cavern'> {
  return value === 'whisper-forest' || value === 'mossbell-cavern';
}

function createEmptyInventory(): Record<HuntingRewardId, number> {
  return {
    'soft-hide': 0,
    'field-ration': 0,
    'beetle-shell': 0,
    'glimmer-core': 0,
  };
}

function uniqueTracks(values: unknown) {
  if (!Array.isArray(values)) return [];
  return HUNTING_TRACK_IDS.filter((id) => values.includes(id));
}

function uniqueWildlife(values: unknown) {
  if (!Array.isArray(values)) return [];
  return HUNTING_WILDLIFE_IDS.filter((id) => values.includes(id));
}

function normalizeDay(day: unknown, fallback = 1) {
  return Math.max(1, Math.floor(Number(day) || fallback));
}

function getTrackDefinition(trackId: HuntingTrackId) {
  return HUNTING_TRACKS.find((track) => track.id === trackId) ?? null;
}

export function createInitialHuntingState(day = 1): HuntingState {
  return {
    version: HUNTING_SAVE_VERSION,
    day: normalizeDay(day),
    journal: [],
    inventory: createEmptyInventory(),
    inspectedTrackIds: [],
    completedTrackIds: [],
    activeTrail: null,
  };
}

export function normalizeHuntingState(value: unknown): HuntingState {
  const initial = createInitialHuntingState();
  if (!value || typeof value !== 'object') return initial;
  const candidate = value as Partial<HuntingState>;
  if (candidate.version !== HUNTING_SAVE_VERSION) return initial;

  const inventorySource = candidate.inventory && typeof candidate.inventory === 'object'
    ? candidate.inventory
    : {};
  const inventory = Object.fromEntries(
    HUNTING_REWARD_IDS.map((rewardId) => {
      const quantity = Number((inventorySource as Record<string, unknown>)[rewardId]);
      return [rewardId, Math.max(0, Math.floor(Number.isFinite(quantity) ? quantity : 0))];
    }),
  ) as Record<HuntingRewardId, number>;

  const inspectedTrackIds = uniqueTracks(candidate.inspectedTrackIds);
  const completedTrackIds = uniqueTracks(candidate.completedTrackIds);

  const sourceTrail = candidate.activeTrail;
  const sourceTrackId = sourceTrail && typeof sourceTrail === 'object'
    ? (sourceTrail as Partial<ActiveHuntingTrail>).trackId
    : null;
  const sourceWildlifeId = sourceTrail && typeof sourceTrail === 'object'
    ? (sourceTrail as Partial<ActiveHuntingTrail>).wildlifeId
    : null;
  const sourceRegion = sourceTrail && typeof sourceTrail === 'object'
    ? (sourceTrail as Partial<ActiveHuntingTrail>).region
    : null;
  const activeTrail = sourceTrail
    && typeof sourceTrail === 'object'
    && isTrackId(sourceTrackId)
    && isWildlifeId(sourceWildlifeId)
    && isTrackRegion(sourceRegion)
    ? getTrackDefinition(sourceTrackId)
    : null;

  return {
    version: HUNTING_SAVE_VERSION,
    day: normalizeDay(candidate.day),
    journal: uniqueWildlife(candidate.journal),
    inventory,
    inspectedTrackIds,
    completedTrackIds,
    activeTrail: activeTrail
      && activeTrail.wildlifeId === (sourceTrail as ActiveHuntingTrail).wildlifeId
      && activeTrail.region === (sourceTrail as ActiveHuntingTrail).region
      && !completedTrackIds.includes(activeTrail.id)
      ? {
        trackId: activeTrail.id,
        wildlifeId: activeTrail.wildlifeId,
        region: activeTrail.region,
      }
      : null,
  };
}

export function loadHuntingState() {
  if (typeof window === 'undefined') return createInitialHuntingState();
  try {
    const saved = window.localStorage.getItem(HUNTING_STORAGE_KEY);
    return saved ? normalizeHuntingState(JSON.parse(saved)) : createInitialHuntingState();
  } catch {
    return createInitialHuntingState();
  }
}

export function persistHuntingState(state: HuntingState) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(HUNTING_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Hunting persistence stays optional when storage is unavailable.
  }
}

export function syncHuntingDay(state: HuntingState, day: number): HuntingState {
  const normalizedDay = normalizeDay(day, state.day);
  if (state.day === normalizedDay) return state;
  return {
    ...state,
    day: normalizedDay,
    inspectedTrackIds: [],
    completedTrackIds: [],
    activeTrail: null,
  };
}

export function getVisibleHuntingTracks(state: HuntingState, region: Extract<RegionId, 'whisper-forest' | 'mossbell-cavern'>) {
  return HUNTING_TRACKS
    .filter((track) => track.region === region)
    .filter((track) => !state.inspectedTrackIds.includes(track.id) && !state.completedTrackIds.includes(track.id))
    .map((track) => track.id);
}

export function getVisibleHuntingTrackDefinitions(
  state: HuntingState,
  region: Extract<RegionId, 'whisper-forest' | 'mossbell-cavern'>,
) {
  const visibleTrackIds = getVisibleHuntingTracks(state, region);
  return HUNTING_TRACKS.filter((track) => visibleTrackIds.includes(track.id));
}

export function getActiveHuntingEncounter(
  state: HuntingState,
  region: Extract<RegionId, 'whisper-forest' | 'mossbell-cavern'>,
) {
  if (!state.activeTrail || state.activeTrail.region !== region) return null;
  return getTrackDefinition(state.activeTrail.trackId);
}

function getNearestTrackAtPoint<T extends HuntingTrackDefinition>(
  tracks: readonly T[],
  point: HuntingPoint,
  location: 'position' | 'encounter',
  range: number,
) {
  return tracks
    .map((track) => ({ track, distance: Math.hypot(point.x - track[location].x, point.y - track[location].y) }))
    .filter(({ distance }) => distance <= range)
    .sort((first, second) => first.distance - second.distance)[0]?.track ?? null;
}

export function getNearestHuntingTrack(
  state: HuntingState,
  region: Extract<RegionId, 'whisper-forest' | 'mossbell-cavern'>,
  point: HuntingPoint,
  range = 1.55,
) {
  return getNearestTrackAtPoint(getVisibleHuntingTrackDefinitions(state, region), point, 'position', range);
}

export function getNearestHuntingEncounter(
  state: HuntingState,
  region: Extract<RegionId, 'whisper-forest' | 'mossbell-cavern'>,
  point: HuntingPoint,
  range = 1.55,
) {
  const encounter = getActiveHuntingEncounter(state, region);
  return encounter ? getNearestTrackAtPoint([encounter], point, 'encounter', range) : null;
}

export function getTotalHuntingRewards(state: HuntingState) {
  return HUNTING_REWARD_IDS.reduce((total, rewardId) => total + state.inventory[rewardId], 0);
}

export function inspectHuntingTrack(state: HuntingState, trackId: HuntingTrackId, day: number): HuntingInspectResult {
  const synced = syncHuntingDay(state, day);
  const track = getTrackDefinition(trackId);
  if (!track) return { outcome: 'missing-track', state: synced, trackId: null, wildlifeId: null };
  if (synced.completedTrackIds.includes(trackId) || synced.inspectedTrackIds.includes(trackId)) {
    return { outcome: 'already-resolved', state: synced, trackId, wildlifeId: track.wildlifeId };
  }
  return {
    outcome: 'inspected',
    state: {
      ...synced,
      inspectedTrackIds: [...synced.inspectedTrackIds, trackId],
      activeTrail: {
        trackId: track.id,
        wildlifeId: track.wildlifeId,
        region: track.region,
      },
    },
    trackId,
    wildlifeId: track.wildlifeId,
  };
}

export function resolveHuntingEncounter(state: HuntingState, wildlifeId: HuntingWildlifeId, day: number): HuntingResolveResult {
  const synced = syncHuntingDay(state, day);
  const activeTrail = synced.activeTrail;
  if (!activeTrail || activeTrail.wildlifeId !== wildlifeId) {
    return { outcome: 'missing-encounter', state: synced, rewardId: null, wildlifeId: null };
  }
  const track = getTrackDefinition(activeTrail.trackId);
  if (!track) return { outcome: 'missing-encounter', state: synced, rewardId: null, wildlifeId: null };

  const journal = synced.journal.includes(wildlifeId) ? synced.journal : [...synced.journal, wildlifeId];
  return {
    outcome: 'captured',
    rewardId: track.rewardId,
    wildlifeId,
    state: {
      ...synced,
      journal,
      inventory: {
        ...synced.inventory,
        [track.rewardId]: synced.inventory[track.rewardId] + 1,
      },
      completedTrackIds: synced.completedTrackIds.includes(track.id)
        ? synced.completedTrackIds
        : [...synced.completedTrackIds, track.id],
      activeTrail: null,
    },
  };
}
