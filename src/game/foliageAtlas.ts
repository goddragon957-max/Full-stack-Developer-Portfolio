import type { Season } from './seasonSystem';
import { paintCrown } from './villageCrown';

export const GRASS_W = 44, GRASS_H = 28;
export const CROWN = 96;
export const VARIETIES = 21;
export const SHADOW = { x: 0, y: VARIETIES * GRASS_H, width: 92, height: 36 };
const crownTop = SHADOW.y + SHADOW.height;
export const grassCell = (variety: number, pose: number) => ({ x: pose * GRASS_W, y: variety * GRASS_H });
export const crownCell = (pose: number) => ({ x: (pose % 5) * CROWN, y: crownTop + Math.floor(pose / 5) * CROWN });

const greens = {
  spring: ['#354612','#456212','#668e1c','#89ae29','#afcb42','#dcdd77'],
  summer: ['#1b4218','#27591b','#428022','#66a82b','#95c639','#c8e06a'],
  autumn: ['#633e19','#87531b','#ad721e','#d39235','#e9b943','#ffe193'],
  winter: ['#5d574c','#867359','#96876e','#b0a281','#cbbe9d','#edf7ff'],
};

// Sprigs are drawn at world-pixel resolution. Each strand keeps its base
// fixed for all ten wind poses and two flattened footstep poses.
function tuft(ctx: CanvasRenderingContext2D, season: Season, flowers: CanvasImageSource, variety: number, pose: number) {
  const colors = greens[season];
  const winter = season === 'winter';
  const lean = pose >= 10 ? 0 : pose - 3;
  const flat = pose === 11 ? 0.8 : pose === 10 ? 0.42 : 0;
  const size = (winter ? 0.64 : season === 'summer' ? 1.13 : 1) * (0.49 + (variety % 4) * 0.16);
  const pixel = (x: number, y: number, color: string, width = 1, height = 1) => {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), width, height);
  };
  if (variety === 20) {
    for (let j = 0; j < 17; j++) {
      const x = 21 + Math.sin(j * 3.7) * 9, y = 20 + Math.cos(j * 2.2) * 2;
      pixel(x, y, winter ? '#9da9ac' : colors[1], 3, 2);
      pixel(x - 1, y - 1, winter ? '#edf5fa' : colors[2 + j % 3], 2);
    }
    return;
  }
  const clover = variety === 10 || variety === 11;
  const lush = variety >= 12;
  const n = lush || clover ? 19 : 6 + variety % 5 * 2;
  ctx.globalAlpha = winter ? 0.07 : 0.18;
  pixel(19 - n / 2, 20, colors[0], n + 5, 3);
  pixel(17 - n / 2, 21, colors[0], n + 4, 2);
  ctx.globalAlpha = winter ? 0.68 : lush ? 0.92 : 0.78;
  for (let i = 0; i < n; i++) {
    const phase = i * 7.23 + variety * 4.52;
    const spread = Math.sin(phase);
    const base = 21 + spread * (lush ? 10 : 5 + variety % 6);
    const ground = 20 + Math.round(1.7 * Math.cos(phase * 2.4));
    const height = Math.round((clover ? 4 : 7.6 + Math.cos(phase * 3) * 4.1) * size * (1 - flat));
    const bend = (spread * (4 + flat * 5) + lean * 0.78) * size;
    for (let j = 0; j <= height; j++) {
      const f = j / height;
      const x = base + bend * f * (0.55 + 0.45 * f);
      const tone = Math.min(5, Math.floor(f * 3.6) + i % 3);
      if (j < height) pixel(x, ground - j, colors[Math.max(0, tone - 2)], 2);
      pixel(x, ground - j, colors[tone]);
    }
    if (clover && i % 3 === 0 && !winter) {
      const x = base + bend, y = ground - height;
      pixel(x - 2, y, colors[1], 5, 2);
      pixel(x - 2, y - 1, colors[3], 2, 2);
      pixel(x + 1, y - 1, colors[2], 2, 2);
      pixel(x - 1, y - 3, colors[4], 2, 2);
    }
  }
  if (!lush) return;
  // Individual flower heads from the village bouquet. Vary their heights
  // and keep the flower attached to the arcing stem even in a gust.
  const heads = [[10,12,11,10], [20,19,9,8], [24,5,7,15], [41,20,8,7]];
  for (let i = 0; i < (variety === 12 ? 2 : 1 + variety % 3); i++) {
    const type = (variety + (i === 1 ? 1 : 0)) % heads.length;
    const base = 15 + i * 6 + (variety % 3);
    const h = Math.max(1, Math.round((8 + (i * 5 + variety * 3) % 9) * (winter ? 0.58 : 1) * (1 - flat)));
    const bend = (i % 2 ? 2 : -3) * (1 + flat) + lean;
    for (let j = 0; j <= h; j++) {
      const x = base + bend * (j / h) ** 1.5;
      pixel(x, 21 - j, colors[1], 2);
      pixel(x, 21 - j, colors[j > h / 2 ? 4 : 2]);
      if (j === Math.round(h * 0.55)) pixel(x - 2, 20 - j, colors[3], 3);
    }
    const top = 21 - h;
    if (winter || season === 'autumn') {
      pixel(base + bend, top - 1, colors[1], 2, 4);
      pixel(base + bend - 1, top - 2, colors[4], 2, 4);
      pixel(base + bend, top - 2, colors[5], 1, 2);
    } else {
      const [sx, sy, sw, sh] = heads[type];
      const w = type === 0 ? 8 - i : type === 2 ? 5 : 5 + (variety + i) % 3;
      ctx.drawImage(flowers, sx, sy, sw, sh, base + bend - Math.floor(w / 2), top - (type === 2 ? 7 : 3), w, type === 2 ? 10 : w);
    }
  }
}

// One atlas per active season. Neither renderer uploads a changing meadow.
export function foliageAtlas(season: Season, flowers: CanvasImageSource, crown: CanvasImageSource) {
  const atlas = document.createElement('canvas');
  atlas.width = 12 * GRASS_W;
  atlas.height = crownTop + 2 * CROWN;
  const ctx = atlas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  for (let v = 0; v < VARIETIES; v++) {
    for (let p = 0; p < 12; p++) {
      const { x, y } = grassCell(v, p);
      ctx.save();
      ctx.translate(x, y);
      ctx.beginPath();
      ctx.rect(0, 0, GRASS_W, GRASS_H);
      ctx.clip();
      tuft(ctx, season, flowers, v, p);
      ctx.restore();
    }
  }
  ctx.save();
  ctx.translate(SHADOW.x + 46, SHADOW.y + 18);
  ctx.scale(1, 0.38);
  const shade = ctx.createRadialGradient(-6, 0, 2, 0, 0, 45);
  shade.addColorStop(0, '#192413a8');
  shade.addColorStop(0.46, '#2432186b');
  shade.addColorStop(1, '#26341500');
  ctx.fillStyle = shade;
  ctx.fillRect(-46,-46,92,92);
  ctx.restore();
  const leaves = document.createElement('canvas');
  leaves.width = leaves.height = CROWN;
  const leafCtx = leaves.getContext('2d', { willReadFrequently: true })!;
  for (let p = 0; p < 10; p++) {
    const { x, y } = crownCell(p);
    paintCrown(leafCtx, crown, p - 3);
    ctx.drawImage(leaves, x, y);
  }
  return atlas;
}
