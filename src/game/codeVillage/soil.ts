import type { FarmPlot } from '../farmLoop';
import { Painter } from './art';

type Cell = Pick<FarmPlot, 'x' | 'y' | 'stage'>;
const NORTH = 1, EAST = 2, SOUTH = 4, WEST = 8;

export function getVillageSoilAsset(plots: readonly Cell[], plot: Cell): string {
  const has = (x: number, y: number) => plots.some(cell => cell.x === x && cell.y === y);
  const joins = (has(plot.x, plot.y - 1) ? NORTH : 0) | (has(plot.x + 1, plot.y) ? EAST : 0)
    | (has(plot.x, plot.y + 1) ? SOUTH : 0) | (has(plot.x - 1, plot.y) ? WEST : 0);
  const stage = plot.stage === 'untilled' || plot.stage === 'watered' ? plot.stage : 'tilled';
  return `code-village:soil:${stage}:${joins}:${plot.x}:${plot.y}`;
}

// Luminance from the village's illustrated untilled earth (22×16 native pixels).
// Sampling in world space continues its lumps and stones across tile joins.
const grain = [
  '4555343455444203454431', '4637624444643645655353', '3503205714464455565552', '4220024303145554655463',
  '4244534244445444233442', '5655444345555555412434', '5555544444554455544345', '5444555556555464542733',
  '4444534454444543346750', '6323543444446444220302', '3134635455545543342013', '2345544471344444333434',
  '5645554221446545545443', '5565302444556445356441', '4443314545454555554465', '3444555255460566455654',
];
const dryEarth = [0x483817, 0x57411b, 0x654b20, 0x745424, 0x845e29, 0x906c30, 0x9e773d, 0xb58d4c];
const dampEarth = [0x392f21, 0x483924, 0x54402a, 0x634c30, 0x725937, 0x7c6440, 0x87714b, 0x99885e];

// Irregular transparent sod fringe. The two ends of an uninterrupted border
// use the same world-space contour even when they belong to different cells.
const bank = [2, 2, 1, 1, 0, 1, 1, 2, 3, 2, 2, 1, 2, 3, 2, 2, 1, 1, 2, 2, 1, 0, 1];

export function createVillageSoilArt(stage: string, joins: number, col: number, row: number) {
  const painter = new Painter(16, 16);
  const palette = stage === 'watered' ? dampEarth : dryEarth;
  // Faint old drill lines remain in the resting field. Hoeing turns them
  // into a bright raised bank and an adjacent shaded cut.
  const profile = stage === 'untilled' ? [0, 0, 0, 0, -1, -1] : [1, 2, 1, 0, -2, -3];
  for (let y = 0; y < 16; y++) {
    const wy = row * 16 + y;
    for (let x = 0; x < 16; x++) {
      const wx = col * 16 + x;
      const distance = Math.min(
        joins & NORTH ? 16 : y - bank[(wx + 3) % bank.length],
        joins & EAST ? 16 : 15 - x - bank[(wy + 7) % bank.length],
        joins & SOUTH ? 16 : 15 - y - bank[(wx + 11) % bank.length],
        joins & WEST ? 16 : x - bank[wy % bank.length],
      );
      if (distance < -1) continue;
      const sample = Number(grain[wy % grain.length][(wx + Math.floor(wy / 16) * 5) % grain[0].length]);
      const ridge = (wx + (Math.floor(wy / 11) % 2)) % 6;
      const value = Math.max(0, Math.min(7, sample + profile[ridge] - (distance === 1 ? 1 : 0)));
      const alpha = distance < 0 ? .22 : distance === 0 ? .60 : distance === 1 ? .90 : 1;
      painter.rect(x, y, 1, 1, palette[value], alpha);
    }
  }
  return painter.finish();
}
