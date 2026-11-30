import { P, Painter, type PixelArt } from './art';

type RoofTone = readonly [base: number, light: number, shade: number];
const CLAY: RoofTone = [P.red, P.redLight, P.redDark];
const SAGE: RoofTone = [P.roof, P.roofLight, P.roofDark];
const SLATE: RoofTone = [P.blue, P.blueLight, P.blueDark];
const PLUM: RoofTone = [P.plum, P.plumLight, P.plumDark];
const STRAW: RoofTone = [P.gold, P.goldLight, P.wood];

/** Shallow hipped roof: staggered individual tiles, lit left rake, dark right hip. */
function roof(p: Painter, ridge: number, eave: number, tone: RoofTone) {
  const [base, light, shade] = tone;
  p.polygon([[16, ridge], [45, ridge], [61, eave], [3, eave]], P.inkSoft);
  p.polygon([[17, ridge + 1], [44, ridge + 1], [58, eave - 1], [5, eave - 1]], base);
  const slope = 12 / (eave - ridge);
  for (let row = 0, y = ridge + 2; y < eave - 1; row++, y += 4) {
    const left = Math.ceil(17 - (y - ridge) * slope);
    const right = Math.floor(44 + (y - ridge) * slope);
    const h = Math.min(4, eave - y);
    for (let tile = 0, x = left - (row % 2) * 3; x < right; tile++, x += 7) {
      const start = Math.max(left, x);
      const end = Math.min(right, x + 6);
      const w = end - start;
      if (w < 2) continue;
      const variation = (tile * 3 + row * 5) % 7;
      p.rect(start, y, w, h - 1, variation === 0 ? light : base);
      p.rect(start, y, Math.max(1, w - 2), 1, variation < 3 ? light : base);
      p.rect(end - 1, y + 1, 1, h - 1, shade);
      p.rect(start + 1, y + h - 1, w - 1, 1, shade);
      if (w > 4 && h === 4 && variation === 4) p.rect(start + 2, y + 2, 2, 1, light);
    }
  }
  p.polygon([[45, ridge + 1], [59, eave - 1], [54, eave - 1]], shade);
  p.line(46, ridge + 3, 57, eave - 2, base);
  p.line(16, ridge, 4, eave - 1, P.creamShade);
  p.rect(16, ridge, 29, 1, P.inkSoft);
  p.rect(17, ridge + 1, 27, 1, light);
  for (let x = 21; x < 44; x += 6) p.rect(x, ridge, 1, 2, shade);
  p.rect(3, eave, 58, 2, P.woodDark);
  p.rect(4, eave, 55, 1, P.creamShade);
  p.rect(7, eave + 2, 50, 2, P.inkSoft, 0.35);
}

function foundation(p: Painter, ground: number) {
  p.rect(8, ground - 7, 49, 6, P.stoneDark);
  p.rect(9, ground - 7, 46, 2, P.stoneLight);
  for (let row = 0; row < 2; row++) {
    const y = ground - 6 + row * 3;
    for (let x = 10 + row * 3; x < 54; x += 8) {
      const w = Math.min(6, 55 - x);
      p.rect(x, y, w, 2, (x + row) % 3 === 0 ? P.stoneLight : P.stone);
    }
  }
}

function walls(p: Painter, top: number, ground: number, timber = false) {
  p.ellipse(33, ground - 1, 28, 2, P.ink, 0.13);
  p.rect(9, ground - 2, 47, 2, P.ink, 0.12);
  p.rect(8, top, 49, ground - top - 2, P.inkSoft);
  p.rect(10, top + 1, 43, ground - top - 5, timber ? P.red : P.cream);
  p.rect(53, top + 1, 3, ground - top - 4, timber ? P.redDark : P.creamShade);
  if (timber) {
    for (let x = 11, plank = 0; x < 52; x += 4, plank++) {
      p.rect(x, top + 2, 2, ground - top - 7, plank % 3 === 0 ? P.redLight : P.red);
      p.rect(x + 2, top + 2, 1, ground - top - 7, P.redDark);
      p.rect(x, top + 7 + plank % 6, 1, 3, P.redDark);
      p.rect(x + 1, ground - 9 - plank % 4, 1, 2, P.redLight);
    }
  } else {
    p.rect(11, top + 3, 40, 2, P.creamLight);
    p.rect(10, ground - 11, 43, 3, P.creamShade);
    for (const [x, offset] of [[12, 13], [46, 9], [18, 7]] as const) {
      p.rect(x, ground - offset, 3, 1, P.creamLight);
      p.rect(x + 2, ground - offset + 1, 2, 1, P.creamShade);
    }
  }
  p.rect(9, top + 1, 2, ground - top - 5, P.woodLight);
  p.rect(52, top + 1, 2, ground - top - 5, P.woodDark);
  p.rect(10, ground - 9, 43, 2, P.woodDark);
  foundation(p, ground);
}

function window(p: Painter, x: number, y: number, w = 9, h = 10, shutters = false) {
  if (shutters) {
    for (const sx of [x - 3, x + w]) {
      p.rect(sx, y + 1, 3, h - 1, P.roofDark);
      p.rect(sx, y + 1, 2, h - 2, P.roof);
      p.rect(sx, y + 3, 2, 1, P.roofLight);
      p.rect(sx, y + h - 3, 2, 1, P.roofLight);
    }
  }
  p.rect(x, y, w, h, P.woodDark);
  p.rect(x, y, w - 1, h - 1, P.creamLight);
  p.rect(x + 1, y + 1, w - 2, h - 3, P.blueDark);
  p.rect(x + 2, y + 2, w - 4, 2, P.blue);
  p.rect(x + 2, y + 2, 2, 1, P.blueLight);
  p.rect(x + Math.floor(w / 2), y + 1, 1, h - 3, P.creamShade);
  p.rect(x + 1, y + Math.floor(h / 2), w - 2, 1, P.creamShade);
  p.rect(x - 1, y + h - 1, w + 2, 2, P.woodDark);
  p.rect(x - 1, y + h - 1, w + 1, 1, P.creamLight);
}

/** Threshold is centered on x=32 and ends at height-2, including the step. */
function door(p: Painter, top: number, ground: number, double = false) {
  const w = double ? 22 : 12;
  const x = 32 - w / 2;
  p.rect(x - 2, top - 2, w + 4, ground - top + 1, P.woodDark);
  p.rect(x - 1, top - 1, w + 2, ground - top, P.creamShade);
  p.rect(x, top, w, ground - top - 1, P.ink);
  p.rect(x + 1, top + 1, w - 2, ground - top - 3, double ? P.redDark : P.woodDark);
  for (let px = x + 2; px < x + w - 1; px += 3) {
    p.rect(px, top + 1, 2, ground - top - 4, double ? P.red : P.wood);
    p.rect(px, top + 2, 1, 3, double ? P.redLight : P.woodLight);
  }
  if (double) {
    p.rect(x + 1, top + 1, w - 2, 1, P.creamLight);
    p.rect(x + 1, ground - 5, w - 2, 1, P.creamShade);
    for (const px of [x + 1, 33]) {
      p.line(px, top + 3, px + 8, ground - 6, P.creamShade);
      p.line(px + 8, top + 3, px, ground - 6, P.cream);
    }
    p.rect(31, top + 1, 2, ground - top - 4, P.woodDark);
    p.rect(30, ground - 11, 1, 2, P.gold);
    p.rect(33, ground - 11, 1, 2, P.gold);
  } else {
    p.rect(x + 3, top + 3, w - 6, 5, P.inkSoft);
    p.rect(x + 4, top + 4, w - 8, 3, P.blueDark);
    p.rect(x + 4, top + 4, 2, 1, P.blueLight);
    p.rect(x + w - 3, ground - 9, 1, 2, P.goldLight);
  }
  p.rect(x - 1, top - 1, 1, ground - top - 1, P.creamLight);
  p.rect(x - 2, ground - 2, w + 4, 1, P.stoneLight);
  p.rect(x - 3, ground - 1, w + 6, 1, P.stone);
  p.rect(x - 3, ground, w + 6, 1, P.stoneDark);
}

function chimney(p: Painter, x: number, y: number) {
  p.rect(x, y + 2, 8, 12, P.inkSoft);
  p.rect(x + 1, y + 3, 5, 10, P.stone);
  p.rect(x + 1, y + 3, 2, 9, P.stoneLight);
  p.rect(x + 1, y + 6, 5, 1, P.stoneDark);
  p.rect(x + 3, y + 9, 3, 1, P.stoneDark);
  p.rect(x - 1, y + 1, 10, 3, P.stoneDark);
  p.rect(x, y, 8, 2, P.stoneLight);
  p.rect(x + 2, y + 1, 5, 1, P.ink);
}

function planter(p: Painter, x: number, y: number, flowers = true) {
  p.rect(x, y, 10, 4, P.woodDark);
  p.rect(x + 1, y + 1, 8, 2, P.wood);
  p.rect(x, y, 10, 1, P.woodLight);
  for (let i = 0; i < 3; i++) {
    const px = x + 1 + i * 3;
    p.rect(px, y - 2 - i % 2, 2, 3, P.leafDark);
    p.rect(px - 1, y - 2, 2, 1, P.leafLight);
    if (flowers) {
      p.rect(px, y - 3 - i % 2, 2, 2, i === 1 ? P.redLight : P.creamLight);
      p.rect(px, y - 3 - i % 2, 1, 1, P.gold);
    }
  }
}

function farmhouse(): PixelArt {
  const p = new Painter(64, 64);
  walls(p, 30, 62);
  chimney(p, 44, 5);
  roof(p, 10, 32, SLATE);
  // The little gable and its attic light sit above the porch on the same axis.
  p.rect(26, 19, 13, 9, P.woodDark);
  p.rect(27, 19, 11, 8, P.cream);
  p.polygon([[32, 11], [42, 20], [22, 20]], P.blueDark);
  p.line(23, 19, 32, 11, P.creamLight);
  p.rect(29, 20, 6, 6, P.woodDark);
  p.rect(30, 21, 4, 4, P.gold);
  p.rect(31, 21, 1, 4, P.creamLight);
  window(p, 14, 39, 9, 10, true);
  window(p, 42, 39, 9, 10, true);
  door(p, 40, 62);
  // A projecting porch roof adds a second depth plane above the entrance.
  p.polygon([[27, 33], [37, 33], [41, 38], [23, 38]], P.woodDark);
  p.polygon([[28, 33], [36, 33], [39, 36], [25, 36]], P.redLight);
  p.rect(24, 37, 16, 1, P.creamLight);
  p.rect(25, 38, 1, 20, P.woodLight);
  p.rect(38, 38, 1, 20, P.woodDark);
  planter(p, 13, 52);
  planter(p, 43, 52);
  return p.finish();
}

function barn(): PixelArt {
  const p = new Painter(64, 64);
  walls(p, 31, 62, true);
  // Louvered cupola sits behind the ridge, sharing the building's roof pitch.
  p.rect(27, 6, 11, 11, P.woodDark);
  p.rect(28, 7, 9, 8, P.creamShade);
  p.rect(29, 8, 7, 6, P.inkSoft);
  for (let y = 9; y < 14; y += 2) p.rect(29, y, 7, 1, P.woodLight);
  p.polygon([[29, 3], [35, 3], [40, 7], [24, 7]], P.woodDark);
  p.polygon([[29, 3], [35, 3], [38, 5], [26, 5]], P.roofLight);
  roof(p, 14, 33, CLAY);
  window(p, 13, 40, 7, 10);
  window(p, 45, 40, 7, 10);
  door(p, 40, 62, true);
  // Compact bound straw beside the right wall; its shadow stays in the footprint.
  p.rect(55, 56, 7, 5, P.woodDark);
  p.polygon([[56, 53], [60, 53], [62, 56], [54, 56]], P.goldLight);
  p.rect(55, 56, 6, 4, P.gold);
  p.rect(56, 57, 4, 1, P.goldLight);
  p.rect(57, 54, 1, 6, P.wood);
  p.rect(60, 55, 1, 5, P.woodDark);
  return p.finish();
}

function cottage(resident: 'hana' | 'jun'): PixelArt {
  const p = new Painter(64, 64);
  const hana = resident === 'hana';
  walls(p, 31, 62);
  chimney(p, hana ? 43 : 13, 6);
  roof(p, 13, 33, hana ? STRAW : SAGE);
  if (hana) {
    for (let x = 10; x < 55; x += 3) {
      const edge = Math.abs(x - 32) / 2;
      const y = 17 + Math.ceil(edge);
      p.line(x, y, x - 1, 32 - x % 3, x % 2 ? P.woodLight : P.goldLight);
    }
  }
  // An inset dormer breaks the broad roof plane without increasing the silhouette.
  p.polygon([[28, 21], [36, 21], [38, 30], [26, 30]], P.woodDark);
  p.rect(28, 22, 8, 7, P.cream);
  p.rect(30, 23, 4, 5, P.blueDark);
  p.rect(30, 23, 2, 1, P.blueLight);
  p.rect(32, 23, 1, 5, P.creamShade);
  p.polygon([[32, 17], [40, 23], [24, 23]], P.woodDark);
  p.line(25, 22, 32, 17, hana ? P.goldLight : P.roofLight);
  p.line(32, 18, 38, 22, hana ? P.wood : P.roofDark);
  p.rect(27, 29, 10, 1, P.creamLight);
  window(p, 14, 40, 9, 10, hana);
  window(p, 42, 40, 9, 10, hana);
  door(p, 41, 62);
  if (hana) {
    planter(p, 13, 53);
    planter(p, 43, 53);
    for (let y = 36; y < 54; y += 4) {
      p.rect(10, y, 1, 5, P.leafDark);
      p.rect(y % 8 === 0 ? 9 : 11, y + 1, 2, 2, P.leaf);
      p.rect(9, y + 1, 1, 1, P.leafLight);
    }
  } else {
    // Low timber cladding and an herb trough distinguish the carpenter's home.
    for (let y = 52; y < 57; y += 2) {
      p.rect(12, y, 11, 1, P.wood);
      p.rect(42, y, 10, 1, P.wood);
    }
    planter(p, 43, 53, false);
    p.rect(14, 53, 7, 4, P.woodDark);
    p.rect(15, 53, 5, 1, P.woodLight);
    p.rect(16, 51, 1, 5, P.stone);
    p.rect(16, 51, 4, 1, P.stoneLight);
  }
  return p.finish();
}

function shop(): PixelArt {
  const p = new Painter(64, 51);
  walls(p, 21, 49);
  chimney(p, 46, 2);
  roof(p, 7, 23, PLUM);
  window(p, 12, 35, 12, 9);
  window(p, 40, 35, 12, 9);
  door(p, 35, 49);
  // Seed emblem and a shallow fabric awning leave the short frontage legible.
  p.rect(22, 25, 20, 6, P.woodDark);
  p.rect(23, 25, 18, 5, P.woodLight);
  p.rect(24, 26, 16, 3, P.cream);
  p.rect(31, 26, 1, 3, P.leafDark);
  p.rect(28, 26, 3, 1, P.leaf);
  p.rect(32, 27, 3, 1, P.leaf);
  p.polygon([[13, 30], [51, 30], [55, 33], [9, 33]], P.plumDark);
  p.polygon([[14, 30], [50, 30], [53, 32], [11, 32]], P.plumLight);
  p.rect(9, 32, 46, 3, P.plum);
  for (let stripe = 0; stripe < 4; stripe++) {
    const x = 11 + 11 * stripe;
    p.rect(x, 32, 5, 2, P.cream);
    p.rect(x + 1, 34, 4, 1, P.creamShade);
  }
  return p.finish();
}

function drawMarketCrop(p: Painter, crop: string, x: number, y: number) {
  if (crop === 'carrot' || crop === 'corn') {
    p.polygon([[x - 6, y + 4], [x - 2, y - 2], [x + 2, y - 5], [x + 5, y - 3], [x + 4, y], [x, y + 3]], P.woodDark);
    const skin = crop === 'corn' ? P.gold : P.redLight;
    p.polygon([[x - 5, y + 3], [x, y - 2], [x + 2, y - 4], [x + 4, y - 2], [x + 1, y + 1]], skin);
    p.line(x, y - 1, x + 2, y - 3, P.goldLight);
    if (crop === 'corn') {
      p.rect(x + 1, y, 1, 1, P.woodLight);
      p.rect(x - 1, y + 1, 1, 1, P.woodLight);
      p.polygon([[x - 5, y + 4], [x - 3, y - 1], [x, y - 3], [x - 1, y + 1]], P.leaf);
      p.line(x - 4, y + 3, x, y + 2, P.leafLight);
    } else {
      p.rect(x - 1, y + 1, 2, 1, P.redDark);
      p.line(x + 3, y - 3, x + 4, y - 7, P.leafDark);
      p.line(x + 4, y - 4, x + 7, y - 6, P.leafLight);
    }
    return;
  }
  if (crop === 'strawberry') {
    p.polygon([[x - 6, y - 3], [x - 3, y - 5], [x + 4, y - 4], [x + 6, y - 2], [x + 3, y + 3], [x, y + 5], [x - 4, y + 2]], P.redDark);
    p.polygon([[x - 5, y - 2], [x - 2, y - 4], [x + 3, y - 3], [x + 4, y], [x, y + 4], [x - 3, y + 1]], P.redLight);
    for (const [dx, dy] of [[-3, -1], [1, 0], [-1, 2]]) p.rect(x + dx, y + dy, 1, 1, P.goldLight);
  } else {
    const pumpkin = crop === 'pumpkin';
    const potato = crop === 'potato';
    const skin = potato ? P.woodLight : pumpkin ? P.gold : P.redLight;
    const shade = potato || pumpkin ? P.woodDark : P.redDark;
    p.ellipse(x, y, 6, 4, shade);
    p.ellipse(x - 1, y - 1, 5, 3, skin);
    p.rect(x - 4, y - 2, 2, 1, potato || pumpkin ? P.goldLight : P.creamShade);
    if (potato) {
      p.rect(x + 1, y - 2, 1, 1, P.wood);
      p.rect(x - 1, y, 1, 1, P.woodDark);
      p.rect(x + 2, y + 1, 2, 1, P.wood);
      return;
    }
    if (pumpkin) {
      p.rect(x - 2, y - 2, 1, 5, P.woodLight);
      p.rect(x + 2, y - 2, 1, 5, P.wood);
    }
  }
  p.line(x - 3, y - 5, x, y - 3, P.leafDark);
  p.line(x + 1, y - 4, x + 3, y - 5, P.leafLight);
  p.rect(x, y - 6, 1, 3, P.leaf);
}

function marketStall(crops: readonly string[]): PixelArt {
  const p = new Painter(64, 64);
  p.ellipse(32, 61, 28, 2, P.ink, 0.13);
  // Empty space between the canvas and counter makes the produce legible.
  for (const x of [15, 47]) {
    p.rect(x, 22, 2, 36, P.woodDark);
    p.rect(x, 23, 1, 33, P.wood);
  }
  p.rect(16, 37, 32, 2, P.woodDark);
  p.rect(17, 37, 30, 1, P.woodLight);
  p.polygon([[12, 13], [52, 13], [61, 29], [3, 29]], P.woodDark);
  for (let stripe = 0; stripe < 7; stripe++) {
    const upper = 12 + stripe * 5.7, lower = 4 + stripe * 8;
    const cream = stripe % 2 === 1;
    p.polygon([[upper, 14], [upper + 5.7, 14], [lower + 8, 29], [lower, 29]], cream ? P.cream : P.redLight);
    p.rect(lower, 29, 8, 3, cream ? P.creamShade : P.red);
    p.rect(lower + 1, 32, 6, 1, cream ? P.creamShade : P.redDark);
  }
  p.rect(12, 13, 40, 1, P.woodLight);
  for (const x of [8, 53]) {
    p.rect(x, 32, 3, 29, P.woodDark);
    p.rect(x, 33, 1, 27, P.woodLight);
    p.rect(x - 1, 59, 5, 2, P.stoneDark);
  }
  p.rect(9, 50, 46, 8, P.woodDark);
  p.rect(10, 51, 44, 5, P.wood);
  p.rect(11, 52, 42, 1, P.woodLight);
  for (const [index, x] of [17, 32, 47].entries()) {
    p.rect(x - 7, 43, 14, 9, P.woodDark);
    p.rect(x - 6, 43, 12, 5, P.soilDark);
    p.rect(x - 5, 44, 10, 1, P.wood);
    if (crops[index]) drawMarketCrop(p, crops[index], x, 44);
    p.rect(x - 7, 48, 14, 2, P.woodLight);
    p.rect(x - 5, 50, 10, 1, P.wood);
  }
  p.rect(26, 60, 12, 1, P.stoneLight);
  p.rect(25, 61, 14, 1, P.stone);
  p.rect(25, 62, 14, 1, P.stoneDark);
  return p.finish();
}

/** Native art pixels; render with the shared ART_SCALE, never resize per building. */
export function createBuildingArt(kind: string, crops: readonly string[] = []): PixelArt {
  switch (kind) {
    case 'farmhouse': return farmhouse();
    case 'barn': return barn();
    case 'shop': return shop();
    case 'hana-cottage': return cottage('hana');
    case 'jun-cottage': return cottage('jun');
    case 'market-stall': return marketStall(crops);
    default: throw new RangeError(`Unknown code village building: ${kind}`);
  }
}
