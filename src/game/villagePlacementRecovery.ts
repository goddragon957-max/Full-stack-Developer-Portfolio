import { FARM_WORLD_BOUNDS, type FarmState } from './farmLoop';
import { FAST_TRAVEL_POSTS, isFarmVillageTillableTerrain, isRegionBlocked } from './openWorld';
import { EXPANDED_VILLAGE_ENABLED } from './villageExpansion';
import { VILLAGE_BUILDING_LAYOUT, VILLAGE_NPC_PATROLS, VILLAGE_PROP_LAYOUT } from './villageLayout';
import { isRanchAreaCell, type VillageLifeState } from './villageLife';

type Cell = { x: number; y: number };

// Only cells where a valid pre-layout save could have built a bed or fence.
function coveredByNewScenery({ x, y }: Cell) {
  const board = VILLAGE_PROP_LAYOUT.board;
  return (y === 18 && x === 2) || (y === 19 && x >= 3 && x <= 16)
    || (x >= board.x && x < board.x + board.w && y >= board.y && y < board.y + board.h);
}

export function recoverVillagePlacements(farm: FarmState, life: VillageLifeState) {
  const pieces = [...farm.plots, ...life.fencePieces];
  if (EXPANDED_VILLAGE_ENABLED || !pieces.some(coveredByNewScenery)) return { farm, life };

  const occupied = new Set(pieces.map(({ x, y }) => `${x},${y}`));
  // Keep the public notices, exits, farm doors and resident patrols reachable.
  const board = VILLAGE_PROP_LAYOUT.board;
  for (let x = board.x; x < board.x + board.w; x++) occupied.add(`${x},${board.y + board.h}`);
  const post = FAST_TRAVEL_POSTS['farm-village'];
  if (post) occupied.add(`${post.x},${post.y}`);
  // The starter-field marker sits across the north edge of plot (22,11).
  for (const x of [21, 22]) occupied.add(`${x},10`);
  for (const b of Object.values(VILLAGE_BUILDING_LAYOUT)) {
    occupied.add(`${b.x + Math.floor(b.w / 2)},${Math.round(b.y + b.h)}`);
  }
  for (const day of Object.values(VILLAGE_NPC_PATROLS)) {
    for (const { start, end } of Object.values(day)) {
      for (let y = Math.floor(Math.min(start.y, end.y)); y < Math.ceil(Math.max(start.y, end.y) + 2); y++) {
        for (let x = Math.floor(Math.min(start.x, end.x)); x < Math.ceil(Math.max(start.x, end.x) + 1); x++) {
          occupied.add(`${x},${y}`);
        }
      }
    }
  }

  const sites: (Cell & { shoulder: boolean })[] = [];
  for (let y: number = FARM_WORLD_BOUNDS.minY; y <= FARM_WORLD_BOUNDS.maxY; y++) {
    for (let x: number = FARM_WORLD_BOUNDS.minX; x <= FARM_WORLD_BOUNDS.maxX; x++) {
      if (occupied.has(`${x},${y}`) || isRanchAreaCell(x, y) || isRegionBlocked('farm-village', x, y)) continue;
      // These patches are visibly grass in all four maps. They sit inside the
      // coarse road rectangles, away from the actual lanes and junctions.
      const shoulder = (y === 8 && x >= 26 && x <= 30)
        || ((y === 9 || y === 10) && x >= 19 && x <= 23)
        || ((y === 18 || y === 19) && x >= 20 && x <= 23);
      if (isFarmVillageTillableTerrain(x, y) || shoulder) sites.push({ x, y, shoulder });
    }
  }

  function relocate<T extends Cell & { id: string }>(piece: T, prefix: string): T {
    if (!coveredByNewScenery(piece)) return piece;
    let closest = -1;
    let best = Infinity;
    for (let i = 0; i < sites.length; i++) {
      const site = sites[i];
      const score = Math.abs(site.x - piece.x) + Math.abs(site.y - piece.y) + (site.shoulder ? 100 : 0);
      if (score < best) { closest = i; best = score; }
    }
    // Finite land: keep an overflow item intact so the next load can rescue
    // it if the player has cleared space. Never overwrite an occupied cell.
    if (closest < 0) return piece;
    const [{ x, y }] = sites.splice(closest, 1);
    return { ...piece, x, y, id: `${prefix}-${x}-${y}` };
  }

  const fencePieces = life.fencePieces.map(piece => relocate(piece, 'ranch-fence'));
  const plots = farm.plots.map(plot => relocate(plot, 'field'));
  return { farm: { ...farm, plots }, life: { ...life, fencePieces } };
}
