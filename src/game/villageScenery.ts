import type { PhaserSpriteSnapshot } from './phaser/bridge';
import type { RanchFencePiece } from './villageLife';
import type { Season } from './seasonSystem';
import { RANCH_FENCE_SPRITES } from './animationCatalog';
import { VILLAGE_BUILDING_LAYOUT } from './villageLayout';

// The forest boundary is already painted into every seasonal map. Only the
// orchard on the open meadow needs sprites; trunks sit at building footprints.
const trees = [
  { id: 'orchard-tree-0', x: 2.27, y: 3.52, size: 2.15 },
  { id: 'orchard-tree-1', x: 16.35, y: 3.58, size: 2.45 },
  { id: 'orchard-tree-4', x: 6.3, y: 9.6, size: 2.4 },
];

export function getVillageTrees(season: Season, tile: number): PhaserSpriteSnapshot[] {
  const path = `/assets/village-landmarks/orchard/${season}`;
  // Source-pixel bounds of the leaves in the shared 96×96 sprite frame.
  const bounds = { x: 10 / 96, y: 6 / 96, width: 76 / 96, height: (season === 'summer' ? 65 : 63) / 96 };
  return trees.flatMap(({ id, x, y, size }) => {
    const tree = {
      x: (x - size / 2) * tile, y: (y - size) * tile,
      width: size * tile, height: size * tile, depth: 10 + y * 10,
    };
    return [
      { ...tree, id, asset: `${path}-trunk.png` },
      { ...tree, id: `${id}-canopy`, asset: `${path}-canopy.png`, canopyFade: { bounds } },
    ];
  });
}

// Pixel offsets from the bottom-left corner of each building. Feet stay on
// its occupied frontage, leaving the door and walkable street clear.
const workyardProps = [
  { asset: 'rain-barrel', building: 'workshop', left: 5, foot: -7, width: 20, height: 25 },
  { asset: 'watering-can', building: 'workshop', left: 1, foot: -1, width: 20, height: 15 },
  { asset: 'hay-cart', building: 'barn', left: 0, foot: -1, width: 32, height: 28 },
  { asset: 'milk-churn', building: 'barn', left: 90, foot: -1, width: 14, height: 23 },
] as const;

export function getVillageFarmLandmarks(tile: number, cartAtBarn = false): PhaserSpriteSnapshot[] {
  const scale = tile / 32;
  return [
    ...workyardProps.filter(prop => !cartAtBarn || prop.asset !== 'milk-churn').map(({ asset, building, left, foot, width, height }) => {
      const { x, y, h } = VILLAGE_BUILDING_LAYOUT[building];
      return {
        id: `workyard-${asset}`, asset: `/assets/village-landmarks/workyard/${asset}.png`,
        x: x * tile + left * scale, y: (y + h) * tile + (foot - height) * scale,
        width: width * scale, height: height * scale,
        depth: 11 + (y + h) * 10 + foot / 32,
      };
    }),
    {
      // Tuck the stock against the right-hand doorjamb, leaving the threshold clear.
      id: 'seed-shop-display', asset: '/assets/village-landmarks/seed-display.png',
      x: 9.01 * tile, y: 7 * tile - 20 * scale, width: 36 * scale, height: 20 * scale, depth: 80.1,
    },
    {
      // The post ends on the north bank, immediately above the first usable plot at (22, 11).
      id: 'starter-field-marker', asset: '/assets/village-landmarks/garden-marker.png',
      x: 22.2 * tile - 15 * scale, y: 11 * tile - 26 * scale, width: 30 * scale, height: 26 * scale, depth: 120,
    },
  ];
}

export function getIllustratedFenceSprites(pieces: readonly RanchFencePiece[], tile: number): PhaserSpriteSnapshot[] {
  const occupied = new Set(pieces.map(piece => `${piece.x},${piece.y}`));
  const result: PhaserSpriteSnapshot[] = [];
  for (const piece of pieces) {
    const x = (piece.x + 0.5) * tile;
    const y = (piece.y + 0.5) * tile;
    const depth = 14 + (piece.y + 1) * 10;
    const id = `fence-${piece.id}`;
    if (occupied.has(`${piece.x + 1},${piece.y}`)) {
      result.push({ id: id + '-across', asset: '/assets/ranch-wood/crossbars.png',
        x, y: y - 5, width: tile, height: 13, depth: depth - 0.2 });
    }
    if (occupied.has(`${piece.x},${piece.y + 1}`)) {
      result.push({ id: id + '-down', asset: '/assets/ranch-wood/rail.png',
        x: x - 2, y, width: 4, height: tile, depth: depth - 0.2 });
    }
    if (piece.kind === 'gate') {
      result.push({ id, asset: RANCH_FENCE_SPRITES.gate, x: x - 16, y: y - 15, width: 32, height: 32, depth });
    } else {
      result.push({ id, asset: '/assets/ranch-wood/post.png', x: x - 3, y: y - 9, width: 6, height: 19, depth });
    }
  }
  return result;
}
