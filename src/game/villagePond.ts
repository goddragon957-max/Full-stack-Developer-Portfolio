import type { FishingSpot } from './fishingLoop';
import type { DayPhase } from './villagePulse';

// Native coordinates on the 512×352 seasonal paintings, two world pixels per texel.
export const POND = { x: 188, y: 216, width: 100, height: 80 };
export type PondState = {
  phase: DayPhase;
  sunny: boolean;
  cast: FishingSpot | null;
};

// The outermost fishing tiles partly contain reeds. Move only the artwork,
// never the cell used for targeting, rewards, or the saved fishing session.
export function pondFloat(spot: FishingSpot): FishingSpot {
  const { bobberX: x, bobberY: y } = spot;
  const px = (x + 0.5) * 16;
  const py = (y + 0.5) * 16;
  const edge: Record<number, [number, number, number]> = {
    13: [246, 259, 228], 14: [228, 261, 237], 15: [201, 271, py],
    16: [202, 270, py], 17: [216, 254, 276], 18: [227, 238, 281],
  };
  const [left, right, row] = edge[y] ?? [px, px, py];
  return { ...spot, bobberX: Math.max(left, Math.min(right, px)) / 16 - 0.5, bobberY: row / 16 - 0.5 };
}

const { width: W, height: H } = POND;
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

// Generate the bed once per map. Keeping the real silhouette (including the
// original pads, stones and rushes) avoids introducing a second shoreline.
function pondBed(map: CanvasImageSource, winter: boolean) {
  const bed = document.createElement('canvas');
  bed.width = W;
  bed.height = H;
  const ctx = bed.getContext('2d')!;
  ctx.drawImage(map, POND.x, POND.y, W, H, 0, 0, W, H);
  const pixels = ctx.getImageData(0, 0, W, H);
  const data = pixels.data;
  const water = new Uint8Array(W * H);
  for (let i = 0; i < water.length; i++) {
    const r = data[4 * i], g = data[4 * i + 1], b = data[4 * i + 2];
    if (r < 96 && b > r + 60 && b > g + 14 && g > r + 22) water[i] = 1;
    else data[i * 4 + 3] = 0;
  }

  // Ignore little gaps beneath the lily pads when finding the bank. Distance
  // in the vertical direction is foreshortened by the top-down perspective.
  const depth = new Float32Array(water.length);
  for (let y = 3; y < H - 3; y++) {
    for (let x = 3; x < W - 3; x++) {
      const i = y * W + x;
      let count = 0;
      for (let dy = -3; dy <= 3; dy++) {
        for (let dx = -3; dx <= 3; dx++) count += water[i + dy * W + dx];
      }
      if (count > 16) depth[i] = 32;
    }
  }
  for (const dir of [1, -1]) {
    for (let j = W + 1; j < depth.length - W - 1; j++) {
      const i = dir === 1 ? j : depth.length - 1 - j;
      depth[i] = Math.min(depth[i], depth[i - dir] + 1, depth[i - dir * W] + 1.4,
        depth[i - dir * W - 1] + 1.72, depth[i - dir * W + 1] + 1.72);
    }
  }

  const sand = winter ? [133, 183, 188] : [168, 173, 111];
  const pool = winter ? [54, 159, 183] : [47, 177, 155];
  const deep = winter ? [24, 84, 136] : [12, 97, 126];
  for (let i = 0; i < water.length; i++) {
    if (!water[i]) continue;
    const x = i % W, y = Math.floor(i / W);
    const grain = (Math.imul(x * 743 + y * 97, 2654435761) >>> 24) / 255 - 0.5;
    const swell = Math.sin(x * 0.24 + y * 0.49) + Math.sin(y * 0.88 - x * 0.1);
    const shelf = Math.sin(x * 0.15 - y * 0.12) + Math.sin(y * 0.18);
    const d = depth[i] + 1.4 * swell + grain * 3 + 2 * shelf;
    const shade = clamp((d - 6) / 17);
    const bankShade = clamp((7 - depth[i]) / 5) * (y < 31 || x > 72 ? 62 : 34);
    const light = grain * (34 - shade * 20) + swell * 6 - bankShade;
    for (let k = 0; k < 3; k++) {
      const shallow = mix(sand[k], pool[k], clamp((d - 1) / 9));
      const c = mix(shallow, deep[k], shade);
      data[4 * i + k] = mix(c + light, data[4 * i + k], 0.30);
    }
  }
  ctx.putImageData(pixels, 0, 0);
  ctx.globalCompositeOperation = 'source-atop';
  // Broken clusters of river pebbles, lit from the top left.
  const stones = [
    [11,36,4],[15,34,2],[12,40,2],[17,38,3],[21,36,1],[9,43,3],
    [33,26,2],[36,25,1],[57,12,3],[61,13,2],[67,9,1],
    [80,30,2],[84,32,2],[83,36,5],[81,39,2],[78,42,1],[80,44,1],
    [60,57,2],[57,60,3],[55,61,1],
    [39,63,1],[28,61,2],[26,58,4],[22,58,1],[20,56,2],
  ];
  const shapes = [
    ['2','0'], ['32','10'], [' 3 ', '221', ' 00'],
    [' 32 ', '3211', ' 100'], [' 32  ', '32221', '21110', ' 000 '],
  ];
  const palette = winter ? ['#0e475e','#488b9a','#8db8c2','#d5e8da']
    : ['#154f56','#50796b','#9bac7b','#ecd695'];
  for (const [x, y, size] of stones) {
    ctx.globalAlpha = 0.78 - 0.025 * depth[y * W + x];
    shapes[size - 1].forEach((row, dy) => {
      for (let dx = 0; dx < row.length; dx++) {
        if (row[dx] === ' ') continue;
        ctx.fillStyle = palette[Number(row[dx])];
        ctx.fillRect(x + dx, y + dy - 1, 1, 1);
      }
    });
  }
  return bed;
}

// Phaser and the fallback renderer share the same small, pixel-aligned surface.
export function createPondPainter(ctx: CanvasRenderingContext2D, map: CanvasImageSource, winter: boolean) {
  const bed = pondBed(map, winter);
  let lastFrame = -1;
  let lastCast: string | undefined;
  let landed = 0;
  return (ms: number, { phase, sunny, cast }: PondState) => {
    const frame = Math.floor(ms / 110);
    if (cast?.id !== lastCast) {
      lastCast = cast?.id;
      landed = ms;
    } else if (frame === lastFrame) return false;
    lastFrame = frame;
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(bed, 0, 0);
    ctx.save();
    ctx.globalCompositeOperation = 'source-atop';
    const gold = phase === 'sunset' && sunny;
    const night = phase === 'night';
    if (gold) {
      const reflection = ctx.createLinearGradient(20, 0, 77, 14);
      reflection.addColorStop(0, '#ffad5300');
      reflection.addColorStop(0.58, '#ffbd5555');
      reflection.addColorStop(1, '#ffad5300');
      ctx.fillStyle = reflection;
      ctx.fillRect(0, 0, W, H);
    }
    // Short staggered ripples, with a few sun glints along one broken path.
    for (let i = 0; i < 65; i++) {
      const wave = frame * 0.17 + i * 4.1;
      const y = 7 + (i * 19 % 61);
      const sun = i < 18 && sunny && !night;
      const x = Math.round((sun ? 55 - y * 0.36 + (i * 17 % 23) : 6 + (i * 43 % 87)) + Math.sin(wave) * 2);
      const intensity = 0.5 + Math.sin(wave * 1.16 + y) * 0.5;
      ctx.globalAlpha = intensity * (sun ? gold ? 0.96 : 0.68 : 0.30);
      ctx.fillStyle = sun ? gold ? '#ffe198' : '#fff8c1' : i % 3 ? '#a0efe0' : '#09415c';
      ctx.fillRect(x, y, 1 + Math.round(intensity * (i % 5)), 1);
      if (sun && intensity > 0.97 && i % 3 === 0) ctx.fillRect(x + 1, y - 1, 1, 3);
    }
    if (cast) {
      const cx = (cast.bobberX + 0.5) * 16 - POND.x;
      const cy = (cast.bobberY + 0.5) * 16 - POND.y;
      for (const delay of [0, 230]) {
        const t = (ms - landed - delay) / 1080;
        if (t < 0 || t >= 1) continue;
        const radius = 5 + Math.round(16 * t);
        ctx.globalAlpha = 0.75 * (1 - t * t);
        ctx.fillStyle = gold ? '#ffe7a6' : '#c2fff2';
        for (let j = 0; j < radius * 6; j++) {
          const a = j * Math.PI / (radius * 3);
          if (Math.sin(a * 5 + t) < -0.84) continue;
          ctx.fillRect(cx + Math.round(Math.cos(a) * radius), cy + Math.round(Math.sin(a) * radius * 0.54), 1, 1);
        }
      }
    }
    ctx.restore();
    return true;
  };
}
