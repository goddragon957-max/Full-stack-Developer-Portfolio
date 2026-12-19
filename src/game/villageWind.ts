import type { Weather } from './weatherSystem';

// Coordinates are on the 512×352 painting. Keep the centre of each lane,
// door thresholds, water, the pen and usable farm plots free of tall stems.
// Each meadow has an uneven fringe and a small, off-centre patch of flowers.
const meadows = [
  // Orchard and north embankment
  [37,54,11,3,5], [57,36,15,8,6], [101,34,32,10,8], [155,50,18,13,8],
  [174,71,9,7,4], [239,42,16,12,9], [263,55,9,3,4], [288,29,23,9,7],
  [332,38,25,12,9], [389,32,25,12,7], [429,48,30,16,13], [468,78,16,22,11],
  // Village green and waysides
  [35,148,20,11,9], [72,142,12,7,6], [97,152,14,5,6], [131,142,19,7,9],
  [180,167,10,12,5], [173,195,12,12,6], [83,193,6,16,5], [194,133,9,3,3],
  [219,125,5,6,3], [229,178,6,7,4], [268,178,7,6,4], [317,155,9,12,6],
  [350,151,17,6,7], [385,159,9,10,5], [473,135,19,4,5],
  // Fence corners, orchard path, far bank of the pond
  [52,241,21,9,7], [29,268,12,13,8], [79,251,4,17,5], [72,283,11,6,5],
  [159,238,4,8,4], [134,291,9,4,4], [180,283,8,10,5], [203,300,10,5,5],
  [278,285,9,12,6], [354,305,27,10,10], [475,201,12,4,5],
];

export interface Tuft {
  x: number;
  y: number;
  variety: number;
  press: number;
}

export function createMeadow(winter = false): Tuft[] {
  let seed = 947;
  const random = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296);
  const tufts: Tuft[] = [];
  for (const [cx, cy, rx, ry, count] of meadows) {
    const flower = 12 + Math.floor(random() * 8);
    const bloom = count >= 5 && ![180, 317, 385].includes(cx);
    const start = random() * Math.PI * 2;
    for (let i = 0; i < count; i++) {
      const angle = start + i * 2.4;
      const radius = Math.sqrt(i / count);
      const x = 2 * Math.round(cx + Math.cos(angle) * radius * rx);
      const y = 2 * Math.round(cy + Math.sin(angle) * radius * ry);
      // Short clover and scattered blades soften the edges of taller drifts.
      let variety;
      if (bloom && i === 0) variety = flower;
      else if (i === 2 && count >= 7) variety = flower % 2 ? 12 : 16;
      else if (i < 2) variety = 10 + Math.floor(random() * 2);
      else variety = Math.floor(random() * 10);
      if (!winter || variety >= 12 || (x + 3 * y) % 7 === 0) tufts.push({ x, y, variety, press: 0 });
    }
  }
  // Low runners and moss at the foot of the stone bell and among the
  // weathered stones on the north shore. No blades extend onto the water.
  for (const [x, y] of [[193,112],[211,113],[197,115],[225,220],[232,217],[272,222],[279,228]]) {
    tufts.push({ x: x * 2, y: y * 2, variety: 20, press: 0 });
  }
  return tufts.sort((a, b) => a.y - b.y);
}

// A single west-to-east front. The second, shorter gust follows a lull.
export function windAt(ms: number, x: number, y: number, weather: Weather) {
  const t = (ms - x * 4.1 - y * 0.74) / 1000;
  const cycle = ((t % 13) + 13) % 13;
  const swell = Math.max(0, 1 - Math.abs(cycle - 3.2) / 1.95);
  const echo = Math.max(0, 1 - Math.abs(cycle - 9.3) / 1.4);
  const breeze = Math.sin(t * 2.65 + y * 0.036) * 0.55 + Math.sin(t * 4.8 + x * 0.05) * 0.4;
  const gust = swell * (0.86 + 0.14 * Math.sin(t * 1.6)) + echo * (0.51 + 0.2 * Math.sin(t * 0.69));
  const strength = weather === 'windy' ? 1.48 : weather === 'snow' ? 0.66 : 1;
  const calm = cycle > 10.7 || cycle < 1.25;
  return strength * (gust * 5 + breeze * (calm ? 0.25 : 1.2) - (cycle > 5 && cycle < 5.8 ? 0.9 : 0));
}

export const bendFrame = (wind: number) => Math.max(-3, Math.min(6, Math.round(wind))) + 3;

export function grassFrame(tuft: Tuft, ms: number, weather: Weather, footX: number, footY: number, decay: number) {
  const dx = tuft.x - footX, dy = tuft.y - footY;
  const pressure = Math.max(0, 1 - (dx * dx + dy * dy * 2) / 576);
  // Stay bent under a stationary boot, then ease back up behind it.
  tuft.press = Math.max(pressure, tuft.press - decay);
  const bend = windAt(ms, tuft.x, tuft.y, weather);
  return tuft.press > 0.6 ? 11 : tuft.press > 0.23 ? 10 : bendFrame(bend);
}
