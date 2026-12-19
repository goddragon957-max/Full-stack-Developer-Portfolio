import type { PhaserSpriteSnapshot } from './phaser/bridge';
import type { DayPhase } from './villagePulse';

export const LATE_MARKET_SIGN = {
  front: '/assets/market/sign-front.png',
  back: '/assets/market/sign-back.png',
} as const;

type LateMarketDisplay = 'hidden' | 'sign' | 'turned' | 'complete';

export type MilkCartStop = 'market' | 'barn' | 'road';

export function getMilkCartStop(phase: DayPhase, clock = '08:00'): MilkCartStop {
  // The light switches to day at 07:00, one hour before the village day rolls over.
  return phase === 'day' && clock >= '08:00' ? 'market' : 'barn';
}

// Milliseconds from the 08:00 bell, then Jun's boot position in village tiles.
// The pond lane turns north before the bell, then east above the travel post.
const milkRoute = [
  [5000, 11.12, 13.25],
  [5550, 11.75, 13.4],
  [6100, 12.45, 12.9],
  [7520, 12.65, 10.1],
  [7950, 13.15, 9.4],
  [9120, 15.0, 8.35],
  [9750, 16.25, 7.94],
  [13400, 23.55, 7.78],
  [14000, 24.5, 7],
] as const;
export const MILK_RUN_END_MS = milkRoute[milkRoute.length - 1][0];
export const MILK_RUN_TICK_MS = 140;

function progress(ms: number, start: number, duration: number) {
  return Math.max(0, Math.min(1, (ms - start) / duration));
}

export function getMilkRun(ms: number) {
  if (ms < 0 || ms >= MILK_RUN_END_MS) return null;
  const leg = Math.max(1, milkRoute.findIndex(([time]) => ms < time));
  const [start, x, y] = milkRoute[leg - 1];
  const [end, nextX, nextY] = milkRoute[leg];
  const t = progress(ms, start, end - start);
  const footX = x + (nextX - x) * t;
  const footY = y + (nextY - y) * t;
  const moving = ms >= milkRoute[0][0];
  const facing = !moving ? 'left' : nextY - y < -(nextX - x) ? 'up' : 'right';
  const jun = {
    x: footX - 0.5, y: footY - 2, facing, moving,
    frame: moving ? [0, 1, 2, 1][Math.floor(ms / MILK_RUN_TICK_MS) % 4] : 1,
  } as const;

  const depth = 10 + footY * 10;
  const load = progress(ms, 3550, 1000);
  // Let the wheels round each corner slightly after Jun changes direction.
  const turn = progress(ms, 5960, 560) - progress(ms, 7810, 560);
  const north = turn >= 0.5;
  const parking = progress(ms, MILK_RUN_END_MS - 600, 600);
  const sideSize = Math.round(49 - 10 * parking);
  const bob = moving ? Math.round(Math.sin(ms / 90)) : 0;
  const cartX = Math.round(footX * 32 - 53 + 29 * turn) + (north ? 7 : 0);
  const cartY = Math.round(footY * 32 - 43 + 16 * turn + 14 * parking) + (north ? 11 : 0) + bob;
  // The north-facing drawing includes the can. Retain its layer invisibly so
  // we can switch back to the side view without loading a texture mid-turn.
  const sprites: PhaserSpriteSnapshot[] = [
    {
      id: 'jun-cart-churn', asset: '/assets/market/hoof-milk-churn.png',
      x: cartX + 14 + Math.round(23 * (1 - load) - 2 * parking),
      y: cartY - 3 + Math.round(18 * (1 - load) - 18 * Math.sin(load * Math.PI) + 2 * parking),
      width: Math.round(18 - 4 * parking), height: Math.round(30 - 7 * parking), depth: depth + 0.1, alpha: north ? 0 : 1,
      moveDurationMs: MILK_RUN_TICK_MS,
    },
    {
      id: 'jun-milk-cart', asset: north ? '/assets/market/milk-cart-north.png' : '/assets/village-landmarks/shipping-handcart.png',
      x: cartX, y: cartY, width: north ? 34 : sideSize, height: north ? 38 : sideSize,
      depth: depth + (north ? 6 : 0.2), moveDurationMs: MILK_RUN_TICK_MS,
    },
  ];
  return { jun, sprites };
}

export function getMilkCartSprites(footprint: PhaserSpriteSnapshot): PhaserSpriteSnapshot[] {
  const scale = footprint.width / 128;
  const base = footprint.y + footprint.height;
  return [
    {
      id: 'jun-cart-churn', asset: '/assets/market/hoof-milk-churn.png',
      x: footprint.x + 103 * scale, y: base - 30 * scale, width: 14 * scale, height: 23 * scale,
      depth: footprint.depth + 0.21,
    },
    {
      id: 'jun-milk-cart', asset: '/assets/village-landmarks/shipping-handcart.png',
      x: footprint.x + 91 * scale, y: base - 29 * scale, width: 39 * scale, height: 39 * scale,
      depth: footprint.depth + 0.22,
    },
  ];
}

export function getLateMarketSprites(footprint: PhaserSpriteSnapshot, stage: LateMarketDisplay, cartStop: MilkCartStop | null = null): PhaserSpriteSnapshot[] {
  if (stage === 'hidden') return [];
  const scale = footprint.width / 128;
  const base = footprint.y + footprint.height;
  const sign = {
    id: 'late-market-sign',
    asset: stage === 'sign' ? LATE_MARKET_SIGN.front : LATE_MARKET_SIGN.back,
    x: footprint.x + 68 * scale,
    y: base - 29 * scale,
    width: 27 * scale,
    height: 18 * scale,
    depth: footprint.depth + 0.2,
  };
  if (stage !== 'complete') return [sign];
  if (cartStop) return cartStop === 'market' ? [sign, ...getMilkCartSprites(footprint)] : [sign];
  return [sign, {
    id: 'late-market-milk-churn',
    asset: '/assets/market/hoof-milk-churn.png',
    x: footprint.x + 103 * scale,
    y: base - 29 * scale,
    width: 16 * scale,
    height: 26 * scale,
    depth: footprint.depth + 0.2,
  }];
}
