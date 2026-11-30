import type { RegionId, WorldDirection } from './openWorld';

export const MINIMAP_WIDTH = 32;
export const MINIMAP_HEIGHT = 22;
export const DEFAULT_REVEAL_RADIUS = 2;

export type MinimapCellId = `${number}:${number}`;

export type MinimapPoint = {
  x: number;
  y: number;
};

export type MinimapMetric = 'diamond' | 'square';

export type MinimapTileKind = 'ground' | 'blocked' | 'water';

export type MinimapMarkerKind =
  | 'exit'
  | 'fast-travel'
  | 'npc'
  | 'story'
  | 'resource'
  | 'trail'
  | 'door'
  | 'prop'
  | 'special';

export type MinimapMarkerReveal = 'always' | 'when-explored';
export type MinimapMarkerVisibility = 'visible' | 'hidden';
export type MinimapPlayerMarkerDirection = `player-${WorldDirection}`;

export type MinimapMarker = MinimapPoint & {
  id: string;
  kind: MinimapMarkerKind;
  edge?: WorldDirection;
  label?: string;
  icon?: string;
  consumed?: boolean;
  reveal?: MinimapMarkerReveal;
};

export type MinimapExploredCellsByRegion<TRegion extends string = RegionId> = Partial<Record<TRegion, MinimapCellId[]>>;

type NormalizeExploredCellsOptions<TRegion extends string> = {
  regionIds: readonly TRegion[];
  width?: number;
  height?: number;
};

type RevealRadiusOptions = {
  width?: number;
  height?: number;
  metric?: MinimapMetric;
  radius?: number;
};

const CELL_ID_PATTERN = /^(-?\d+)\s*[:|,]\s*(-?\d+)$/;

function coerceFiniteInt(value: unknown) {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? Math.floor(numeric) : null;
}

function isWithinBounds(
  x: number,
  y: number,
  width = MINIMAP_WIDTH,
  height = MINIMAP_HEIGHT,
) {
  return x >= 0 && x < width && y >= 0 && y < height;
}

function compareCellIds(first: MinimapCellId, second: MinimapCellId, width: number, height: number) {
  const firstPoint = parseMinimapCellId(first, width, height);
  const secondPoint = parseMinimapCellId(second, width, height);
  if (!firstPoint || !secondPoint) return first.localeCompare(second);
  if (firstPoint.y !== secondPoint.y) return firstPoint.y - secondPoint.y;
  return firstPoint.x - secondPoint.x;
}

function normalizePoint(
  value: unknown,
  width = MINIMAP_WIDTH,
  height = MINIMAP_HEIGHT,
): MinimapPoint | null {
  if (!value || typeof value !== 'object') return null;
  const candidate = value as Partial<MinimapPoint>;
  const x = coerceFiniteInt(candidate.x);
  const y = coerceFiniteInt(candidate.y);
  if (x === null || y === null || !isWithinBounds(x, y, width, height)) return null;
  return { x, y };
}

function normalizeCellIdCollection(
  value: unknown,
  width = MINIMAP_WIDTH,
  height = MINIMAP_HEIGHT,
) {
  const seen = new Set<MinimapCellId>();
  const normalized: MinimapCellId[] = [];
  const pushPoint = (point: MinimapPoint | null) => {
    if (!point) return;
    const id = toMinimapCellId(point.x, point.y);
    if (seen.has(id)) return;
    seen.add(id);
    normalized.push(id);
  };

  if (Array.isArray(value)) {
    for (const entry of value) {
      pushPoint(typeof entry === 'string' ? parseMinimapCellId(entry, width, height) : normalizePoint(entry, width, height));
    }
  } else if (value && typeof value === 'object') {
    for (const [cellId, present] of Object.entries(value as Record<string, unknown>)) {
      if (!present) continue;
      pushPoint(parseMinimapCellId(cellId, width, height));
    }
  }

  return normalized.sort((first, second) => compareCellIds(first, second, width, height));
}

export function toMinimapCellId(x: number, y: number): MinimapCellId {
  return `${Math.floor(x)}:${Math.floor(y)}`;
}

export function parseMinimapCellId(
  value: unknown,
  width = MINIMAP_WIDTH,
  height = MINIMAP_HEIGHT,
): MinimapPoint | null {
  if (typeof value !== 'string') return null;
  const match = value.match(CELL_ID_PATTERN);
  if (!match) return null;
  const x = Number(match[1]);
  const y = Number(match[2]);
  if (!isWithinBounds(x, y, width, height)) return null;
  return { x, y };
}

export function normalizeExploredCellsByRegion<TRegion extends string>(
  value: unknown,
  options: NormalizeExploredCellsOptions<TRegion>,
): Record<TRegion, MinimapCellId[]> {
  const { regionIds, width = MINIMAP_WIDTH, height = MINIMAP_HEIGHT } = options;
  const candidate = value && typeof value === 'object' ? value as Record<string, unknown> : {};
  return Object.fromEntries(
    regionIds.map((region) => [region, normalizeCellIdCollection(candidate[region], width, height)]),
  ) as Record<TRegion, MinimapCellId[]>;
}

export function getCellsInRevealRadius(
  center: MinimapPoint,
  radius = DEFAULT_REVEAL_RADIUS,
  options: Omit<RevealRadiusOptions, 'radius'> = {},
) {
  const { width = MINIMAP_WIDTH, height = MINIMAP_HEIGHT, metric = 'diamond' } = options;
  const normalizedRadius = Math.max(0, Math.floor(radius));
  const cells: MinimapPoint[] = [];

  for (let y = center.y - normalizedRadius; y <= center.y + normalizedRadius; y += 1) {
    for (let x = center.x - normalizedRadius; x <= center.x + normalizedRadius; x += 1) {
      if (!isWithinBounds(x, y, width, height)) continue;
      const distance = metric === 'square'
        ? Math.max(Math.abs(x - center.x), Math.abs(y - center.y))
        : Math.abs(x - center.x) + Math.abs(y - center.y);
      if (distance <= normalizedRadius) cells.push({ x, y });
    }
  }

  return cells;
}

export function revealExploredCellsByRegion<TRegion extends string>(
  exploredByRegion: MinimapExploredCellsByRegion<TRegion>,
  region: TRegion,
  center: MinimapPoint,
  options: RevealRadiusOptions = {},
): Record<TRegion, MinimapCellId[]> {
  const {
    width = MINIMAP_WIDTH,
    height = MINIMAP_HEIGHT,
    metric = 'diamond',
    radius = DEFAULT_REVEAL_RADIUS,
  } = options;
  const nextCells = [
    ...(exploredByRegion[region] ?? []),
    ...getCellsInRevealRadius(center, radius, { width, height, metric }).map((cell) => toMinimapCellId(cell.x, cell.y)),
  ];

  return {
    ...(exploredByRegion as Record<TRegion, MinimapCellId[]>),
    [region]: normalizeCellIdCollection(nextCells, width, height),
  };
}

export function isMinimapCellExplored(
  exploredCells: readonly MinimapCellId[] | undefined,
  point: MinimapPoint | MinimapCellId,
) {
  if (!exploredCells?.length) return false;
  const id = typeof point === 'string' ? point : toMinimapCellId(point.x, point.y);
  return exploredCells.includes(id);
}

export function classifyPlayerMarkerDirection(facing: WorldDirection): MinimapPlayerMarkerDirection {
  return `player-${facing}`;
}

export function classifyMinimapTile({ blocked, water }: { blocked: boolean; water: boolean }): MinimapTileKind {
  if (water) return 'water';
  if (blocked) return 'blocked';
  return 'ground';
}

export function getDefaultMarkerReveal(kind: MinimapMarkerKind): MinimapMarkerReveal {
  return kind === 'resource' || kind === 'trail' ? 'when-explored' : 'always';
}

export function getMinimapMarkerVisibility(
  marker: MinimapMarker,
  exploredCells: readonly MinimapCellId[] = [],
): MinimapMarkerVisibility {
  if (marker.consumed) return 'hidden';
  const reveal = marker.reveal ?? getDefaultMarkerReveal(marker.kind);
  if (reveal === 'always') return 'visible';
  return isMinimapCellExplored(exploredCells, marker) ? 'visible' : 'hidden';
}

export function getVisibleMinimapMarkers(
  markers: readonly MinimapMarker[],
  exploredCells: readonly MinimapCellId[] = [],
) {
  return markers.filter((marker) => getMinimapMarkerVisibility(marker, exploredCells) === 'visible');
}
