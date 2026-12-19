import { CROP_ITEM_SPRITES, EFFECT_SPRITES } from './animationCatalog';
import type { CropType } from './farmLoop';
import type { PhaserSpriteSnapshot } from './phaser/bridge';

export function getPotatoSoupSprites(hanaFeetX: number, hanaFeetY: number, depth: number, tick: number): PhaserSpriteSnapshot[] {
  // The handle reaches up towards Hana's hand, clear of the front step.
  const x = hanaFeetX - 47;
  const y = hanaFeetY - 32;
  const steam = [0, 4].map(offset => {
    const age = (tick + offset) % 8;
    const size = 14 + age * 2;
    return {
      id: `hana-steam-${offset}`, asset: EFFECT_SPRITES.smoke,
      x: x + 8 + offset - age, y: y - 2 - age * 5,
      width: size, height: size, depth: depth + 0.2,
      alpha: (8 - age) / 8,
    };
  });
  return [{ id: 'hana-potato-soup', asset: '/assets/market/hana-potato-soup.png',
    x, y, width: 38, height: 38, depth: depth + 0.1 }, ...steam];
}

export function getIllustratedMarketSprites(
  footprint: PhaserSpriteSnapshot,
  stock: readonly CropType[],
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
    y: stall.y + 39 * scale,
    width: 58 * scale,
    height: 32 * scale,
    depth: stall.depth + 0.04,
  };
  const front = { ...crate, id: 'market-crate-front', asset: '/assets/market/produce-crate-front.png', depth: stall.depth + 0.12 };
  if (stock.length !== 2 && stock.length !== 3) return [stall, crate, front];

  // Keep the back pair in place when Hana takes the potato by the front rail.
  const centers = [[53, 52], [75, 52], [63, 57]];
  const displays = stock.map((crop, slot) => {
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
