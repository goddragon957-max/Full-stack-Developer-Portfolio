import { CROP_ITEM_SPRITES } from './animationCatalog';
import type { CropType } from './farmLoop';
import type { PhaserSpriteSnapshot } from './phaser/bridge';

export function getIllustratedMarketSprites(
  footprint: PhaserSpriteSnapshot,
  delivered: readonly CropType[],
): PhaserSpriteSnapshot[] {
  // Match the drawing's 4:3 aspect ratio and put its feet on the original frontage.
  const scale = footprint.width / 128;
  const height = 96 * scale;
  const stall = {
    ...footprint,
    asset: '/assets/market/empty-stall.png',
    y: footprint.y + footprint.height - height,
    height,
  };
  const crate = {
    id: 'market-crate',
    asset: '/assets/market/produce-crate.png',
    x: stall.x + 35 * scale,
    y: stall.y + 43 * scale,
    width: 58 * scale,
    height: 32 * scale,
    depth: stall.depth + 0.04,
  };
  const front = { ...crate, id: 'market-crate-front', asset: '/assets/market/produce-crate-front.png', depth: stall.depth + 0.12 };
  if (delivered.length !== 3) return [stall, crate, front];

  // The back pair sits higher than the third crop, which rests against the front rail.
  const centers = [[53, 56], [75, 56], [63, 61]];
  const displays = delivered.map((crop, slot) => {
    const id = `market-display-${slot + 1}`;
    const depth = stall.depth + 0.06 + slot * 0.02;
    if (crop === 'potato') {
      return { ...crate, id, asset: `/assets/market/crate-potato-${slot + 1}.png`, depth };
    }
    const [x, y] = centers[slot];
    return { id, asset: CROP_ITEM_SPRITES[crop], x: stall.x + (x - 8) * scale, y: stall.y + (y - 8) * scale,
      width: 16 * scale, height: 16 * scale, depth };
  });
  return [stall, crate, ...displays, front];
}
