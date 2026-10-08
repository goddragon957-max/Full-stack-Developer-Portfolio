import type { MovementDirection } from './movementInput';
import {
  INTERIOR_INFO,
  INTERIOR_WORLD_HEIGHT,
  INTERIOR_WORLD_WIDTH,
  isInteriorBlocked,
} from './interiorWorld';
import { getNearestEntity } from './interactionTarget';

export const HOMESTEAD_SIZE = { width: 960, height: 640 };
export const HOMESTEAD_SPAWN = { x: 16, y: 15, facing: 'up' as const };
export type HomesteadLocation = 'yard' | 'interior';
export type HomesteadPlayer = {
  x: number;
  y: number;
  facing: MovementDirection;
  walking: boolean;
};

export const HOMESTEAD_INTERIOR_ENTRY = { ...INTERIOR_INFO.farmhouse.entry };
const farmhouseExit = INTERIOR_INFO.farmhouse.interactions.find((item) => item.id === 'exitDoor')!;
// Copy the existing exit record so pilot consumers cannot mutate the original game.
export const HOMESTEAD_INTERIOR_EXIT = { ...farmhouseExit, dialogue: [...farmhouseExit.dialogue] };

const CELL_SIZE = 32;
const ART_SCALE = 0.625;
// Native 1536x1024 artwork coordinates; the UI scales this scene to 960x640.
const WALKABLE_POLYGON = [
  [610, 994], [937, 986], [920, 929], [1030, 902], [1105, 876],
  [1196, 917], [1400, 917], [1440, 851], [1480, 751], [1460, 669],
  [1490, 570], [1460, 494], [1384, 440], [1320, 412], [1250, 388],
  [1220, 353], [1230, 297], [1196, 267], [1140, 307], [1126, 356],
  [1080, 390], [1000, 421], [887, 447], [888, 412], [794, 412],
  [785, 429], [722, 466], [656, 432], [604, 408], [573, 389],
  [518, 347], [453, 304], [392, 281], [304, 293], [264, 316],
  [309, 385], [369, 420], [414, 462], [492, 505], [541, 582],
  [497, 648], [504, 710], [576, 755], [660, 810], [682, 869], [662, 920],
] as const;

const STEP: Record<MovementDirection, { x: number; y: number }> = {
  up: { x: 0, y: -1 }, down: { x: 0, y: 1 },
  left: { x: -1, y: 0 }, right: { x: 1, y: 0 },
};

function nativeFoot(x: number, y: number) {
  return { x: (x + 0.5) * CELL_SIZE / ART_SCALE, y: (y + 0.5) * CELL_SIZE / ART_SCALE };
}

export function canStandInHomestead(x: number, y: number, location: HomesteadLocation = 'yard'): boolean {
  if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0) return false;
  if (location === 'interior') {
    return x < INTERIOR_WORLD_WIDTH && y < INTERIOR_WORLD_HEIGHT && !isInteriorBlocked('farmhouse', x, y);
  }
  if (x >= HOMESTEAD_SIZE.width / CELL_SIZE || y >= HOMESTEAD_SIZE.height / CELL_SIZE) return false;
  const foot = nativeFoot(x, y);
  if (((foot.x - 1320) / 65) ** 2 + ((foot.y - 853) / 55) ** 2 <= 1) return false;
  if (foot.x >= 680 && foot.x <= 738 && foot.y >= 360 && foot.y <= 438) return false;
  if (foot.x >= 1135 && foot.x <= 1190 && foot.y >= 280 && foot.y <= 350) return false;
  let inside = false;
  for (let i = 0, j = WALKABLE_POLYGON.length - 1; i < WALKABLE_POLYGON.length; j = i++) {
    const [ax, ay] = WALKABLE_POLYGON[i];
    const [bx, by] = WALKABLE_POLYGON[j];
    if ((ay > foot.y) !== (by > foot.y) && foot.x < (bx - ax) * (foot.y - ay) / (by - ay) + ax) inside = !inside;
  }
  return inside;
}

export function createHomesteadPlayer(): HomesteadPlayer {
  return { ...HOMESTEAD_SPAWN, walking: false };
}

// The UI owns the shared 170ms cadence; each call represents exactly one step.
export function moveInHomestead(
  player: HomesteadPlayer,
  direction: MovementDirection,
  location: HomesteadLocation,
): HomesteadPlayer {
  const x = player.x + STEP[direction].x;
  const y = player.y + STEP[direction].y;
  if (!canStandInHomestead(player.x, player.y, location) || !canStandInHomestead(x, y, location)) {
    return { ...player, facing: direction, walking: false };
  }
  return { x, y, facing: direction, walking: true };
}

export function getHomesteadInteraction(
  player: HomesteadPlayer,
  location: HomesteadLocation,
): 'door' | 'mailbox' | 'exit' | null {
  if (!canStandInHomestead(player.x, player.y, location)) return null;
  if (location === 'interior') {
    return getNearestEntity(player, [HOMESTEAD_INTERIOR_EXIT]) ? 'exit' : null;
  }
  const foot = nativeFoot(player.x, player.y);
  // Both approaches naturally face up. Nearby prompts also remain usable after turning.
  if (Math.hypot(foot.x - 845, foot.y - 435) * ART_SCALE <= CELL_SIZE) return 'door';
  if (Math.hypot(foot.x - 699, foot.y - 457) * ART_SCALE <= CELL_SIZE) return 'mailbox';
  return null;
}
