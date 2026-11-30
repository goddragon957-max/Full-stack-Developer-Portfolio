import type { PhaserSpriteSnapshot } from './phaser/bridge';

export const LATE_MARKET_SIGN = {
  front: '/assets/market/sign-front.png',
  back: '/assets/market/sign-back.png',
} as const;

type LateMarketDisplay = 'hidden' | 'sign' | 'complete';

export function getLateMarketSprites(footprint: PhaserSpriteSnapshot, stage: LateMarketDisplay): PhaserSpriteSnapshot[] {
  if (stage === 'hidden') return [];
  const scale = footprint.width / 128;
  const base = footprint.y + footprint.height;
  const sign = {
    id: 'late-market-sign',
    asset: stage === 'complete' ? LATE_MARKET_SIGN.back : LATE_MARKET_SIGN.front,
    x: footprint.x + 68 * scale,
    y: base - 29 * scale,
    width: 27 * scale,
    height: 18 * scale,
    depth: footprint.depth + 0.2,
  };
  if (stage === 'sign') return [sign];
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
