import { P, Painter, type PixelArt } from './art';

type Point = readonly [number, number];
const cropIds = ['potato', 'strawberry', 'carrot', 'tomato', 'corn', 'pumpkin'];
const stages = ['planted', 'watered', 'growing-1', 'growing-2', 'ready'];

function leaf(p: Painter, root: Point, tip: Point, broad = false) {
  const [x, y] = root;
  const [tx, ty] = tip;
  const middleX = Math.round((x + tx) / 2);
  const middleY = Math.round((y + ty) / 2);
  const width = broad ? 3 : 2;
  p.polygon([[x, y + 1], [middleX - width, middleY], [tx, ty], [middleX + width, middleY - 1]], P.leafDark);
  p.polygon([[x, y], [middleX - width + 1, middleY], [tx, ty], [middleX + width - 1, middleY - 1]], P.leaf);
  p.line(x, y, tx, ty, P.leafLight);
}

function flower(p: Painter, x: number, y: number) {
  p.rect(x - 1, y - 2, 2, 4, P.creamLight);
  p.rect(x - 2, y - 1, 4, 2, P.white);
  p.rect(x - 1, y - 1, 1, 1, P.gold);
}

function sprout(p: Painter, crop: string, watered: boolean) {
  const seed = crop === 'carrot' ? P.woodLight : crop === 'corn' ? P.gold : P.creamShade;
  p.polygon([[6, 20], [8, 19], [10, 20], [9, 22], [7, 22]], seed);
  p.rect(7, 20, 1, 1, P.creamLight);
  if (!watered) {
    p.line(8, 20, 9, 19, P.leafDark);
    return;
  }
  p.line(8, 21, 8, 18, P.leafDark);
  leaf(p, [8, 19], [5, 17]);
  leaf(p, [8, 19], [11, 16]);
}

function potato(p: Painter, stage: number) {
  const top = stage === 2 ? 15 : 10;
  p.line(8, 21, 8, top, P.leafDark, 2);
  p.line(8, 20, 8, top, P.leaf);
  leaf(p, [8, 19], [3, 15], true);
  leaf(p, [8, 17], [12, 13], true);
  if (stage >= 3) {
    p.line(8, 18, 4, 12, P.leafDark);
    p.line(9, 17, 12, 10, P.leafDark);
    leaf(p, [5, 14], [2, 10], true);
    leaf(p, [8, 13], [6, 8], true);
    leaf(p, [10, 14], [14, 11], true);
    leaf(p, [9, 12], [10, 7], true);
    flower(p, 5, 10);
  }
  if (stage === 4) {
    // Exposed tuber shoulders identify the harvest without painting any soil.
    p.ellipse(5, 20, 3, 2, P.woodDark);
    p.ellipse(5, 19, 3, 2, P.creamShade);
    p.ellipse(10, 20, 3, 2, P.woodDark);
    p.ellipse(10, 19, 3, 2, P.gold);
    p.rect(4, 18, 2, 1, P.creamLight);
    p.rect(9, 18, 2, 1, P.goldLight);
    p.rect(5, 20, 1, 1, P.wood);
    p.rect(11, 20, 1, 1, P.wood);
    leaf(p, [8, 18], [6, 14], true);
  }
}

function strawberry(p: Painter, stage: number) {
  p.line(8, 21, 8, stage === 2 ? 17 : 14, P.leafDark);
  leaf(p, [8, 20], [4, 16], true);
  leaf(p, [8, 19], [11, 15], true);
  leaf(p, [8, 19], [8, 13], true);
  if (stage >= 3) {
    leaf(p, [7, 18], [3, 12], true);
    leaf(p, [8, 17], [7, 10], true);
    leaf(p, [9, 18], [13, 12], true);
    leaf(p, [8, 20], [2, 17], true);
    leaf(p, [9, 20], [14, 17], true);
  }
  if (stage === 3) { flower(p, 4, 17); flower(p, 11, 18); }
  if (stage === 4) {
    for (const [x, y] of [[4, 17], [11, 18]]) {
      p.polygon([[x - 2, y], [x + 2, y], [x + 3, y + 2], [x, y + 5], [x - 3, y + 2]], P.redDark);
      p.polygon([[x - 1, y], [x + 1, y], [x + 2, y + 2], [x, y + 4], [x - 2, y + 2]], P.red);
      p.rect(x - 1, y + 1, 1, 1, P.redLight);
      p.rect(x, y + 2, 1, 1, P.goldLight);
      p.rect(x - 1, y + 3, 1, 1, P.goldLight);
      p.line(x - 2, y, x + 2, y, P.leaf);
      p.rect(x, y - 1, 1, 2, P.leafDark);
    }
  }
}

function carrot(p: Painter, stage: number) {
  const rootY = stage === 4 ? 17 : 21;
  const top = stage === 2 ? 13 : stage === 3 ? 8 : 4;
  p.line(8, 21, 8, top, P.leafDark);
  // Feathery divided fronds distinguish carrots from broad-leaf crops.
  for (const [tx, ty] of [[3, top + 3], [7, top], [12, top + 2]]) {
    p.line(8, rootY, tx, ty, P.leaf);
    for (let step = 0; step < 3; step++) {
      const y = ty + 2 + step * 2;
      if (y >= rootY) continue;
      const x = Math.round(tx + (8 - tx) * ((y - ty) / (rootY - ty)));
      p.line(x, y, x - 2, y - 2, P.leafLight);
      p.line(x, y + 1, x + 2, y - 1, P.leafDark);
    }
  }
  if (stage === 4) {
    p.polygon([[6, 17], [10, 17], [11, 19], [8, 23], [5, 19]], P.redDark);
    p.polygon([[6, 18], [9, 18], [9, 20], [8, 22], [6, 20]], P.redLight);
    p.rect(6, 18, 1, 2, P.gold);
    p.rect(9, 19, 1, 1, P.red);
    p.rect(7, 21, 1, 1, P.red);
    p.rect(7, 16, 2, 2, P.leaf);
  }
}

function tomato(p: Painter, stage: number) {
  const top = stage === 2 ? 14 : 5;
  p.line(8, 21, 8, top, P.leafDark, 2);
  p.line(8, 21, 8, top, P.leaf);
  leaf(p, [8, 19], [3, 15]);
  leaf(p, [9, 17], [13, 12]);
  if (stage >= 3) {
    p.line(8, 14, 4, 10, P.leafDark);
    p.line(9, 16, 12, 12, P.leafDark);
    leaf(p, [8, 10], [5, 6]);
    leaf(p, [9, 8], [11, 3]);
    leaf(p, [5, 11], [2, 8]);
    leaf(p, [10, 14], [14, 9]);
    for (const [x, y] of [[4, 14], [11, 18], [11, 9]]) {
      p.ellipse(x, y, 3, 3, stage === 4 ? P.redDark : P.leafDark);
      p.ellipse(x, y - 1, 2, 2, stage === 4 ? P.red : P.leaf);
      p.rect(x - 1, y - 2, 1, 1, stage === 4 ? P.redLight : P.leafLight);
      p.line(x - 1, y - 3, x + 1, y - 3, P.leafDark);
      p.rect(x, y - 4, 1, 2, P.leaf);
    }
  }
}

function corn(p: Painter, stage: number) {
  const top = stage === 2 ? 12 : stage === 3 ? 5 : 3;
  p.line(8, 21, 8, top, P.leafDark, 2);
  p.line(8, 21, 8, top, P.leafLight);
  p.polygon([[8, 21], [5, 16], [2, 14], [3, 18], [6, 21]], P.leaf);
  p.line(3, 15, 8, 21, P.leafLight);
  p.polygon([[9, 18], [11, 14], [14, 12], [14, 15], [10, 18]], P.leafDark);
  p.line(9, 18, 13, 14, P.leaf);
  if (stage >= 3) {
    p.polygon([[8, 13], [5, 8], [2, 7], [3, 11], [6, 14]], P.leaf);
    p.line(3, 8, 8, 14, P.leafLight);
    p.polygon([[9, 10], [11, 6], [14, 4], [13, 8], [10, 11]], P.leafDark);
    for (const [x, y] of [[5, 13], [11, 10]]) {
      p.polygon([[x, y - 3], [x + 2, y - 2], [x + 2, y + 3], [x, y + 5], [x - 2, y + 2], [x - 1, y - 2]], P.leafDark);
      p.rect(x - 1, y - 2, 2, 5, stage === 4 ? P.gold : P.leafLight);
      if (stage === 4) {
        for (let row = y - 2; row <= y + 2; row += 2) p.rect(x - 1, row, 1, 1, P.goldLight);
        p.line(x, y - 4, x + 1, y - 3, P.creamShade);
      }
      p.line(x - 2, y + 1, x, y + 5, P.leaf);
    }
  }
  if (stage === 4) {
    p.line(8, 5, 8, 1, P.gold);
    p.line(8, 4, 5, 2, P.goldLight);
    p.line(8, 4, 11, 2, P.gold);
  }
}

function pumpkin(p: Painter, stage: number) {
  p.line(3, 21, 11, 21, P.leafDark);
  p.line(8, 21, 7, 16, P.leaf);
  leaf(p, [7, 19], [4, 13], true);
  leaf(p, [8, 19], [11, 15], true);
  if (stage >= 3) {
    p.polygon([[2, 15], [1, 12], [4, 12], [5, 9], [7, 12], [9, 13], [7, 17], [4, 17]], P.leafDark);
    p.polygon([[2, 13], [4, 13], [5, 11], [6, 13], [8, 14], [6, 16], [4, 16]], P.leaf);
    p.line(5, 12, 6, 17, P.leafLight);
    if (stage === 3) {
      p.ellipse(10, 20, 3, 2, P.leafDark);
      p.ellipse(10, 19, 2, 2, P.grass);
      flower(p, 12, 16);
    } else {
      p.ellipse(9, 18, 5, 4, P.redDark);
      p.ellipse(9, 17, 5, 3, P.redLight);
      p.ellipse(9, 18, 3, 4, P.red);
      p.ellipse(9, 18, 2, 3, P.redLight);
      p.line(7, 16, 7, 20, P.gold);
      p.rect(5, 16, 1, 2, P.gold);
      p.line(9, 15, 8, 12, P.woodDark, 2);
      p.rect(8, 12, 1, 2, P.leaf);
    }
  }
}

/** Transparent plant only, native 16x24; root baseline y=22. The terrain
 * renderer owns all soil/wet-soil. Empty or unsupported stages draw nothing. */
export function createCropArt(crop: string, stage: string): PixelArt {
  const p = new Painter(16, 24);
  const id = crop.toLowerCase();
  const growth = stages.indexOf(stage);
  if (!cropIds.includes(id) || growth < 0) return p.finish();
  if (growth < 2) sprout(p, id, growth === 1);
  else {
    switch (id) {
      case 'potato': potato(p, growth); break;
      case 'strawberry': strawberry(p, growth); break;
      case 'carrot': carrot(p, growth); break;
      case 'tomato': tomato(p, growth); break;
      case 'corn': corn(p, growth); break;
      case 'pumpkin': pumpkin(p, growth); break;
    }
  }
  return p.finish();
}

function sparkle(p: Painter, x: number, y: number, size: number) {
  p.polygon([[x, y - size], [x + 1, y - 1], [x + size, y], [x + 1, y + 1], [x, y + size], [x - 1, y + 1], [x - size, y], [x - 1, y - 1]], P.gold);
  p.rect(x, y - 1, 1, 2, P.creamLight);
}

function ripple(p: Painter, y: number, radius: number) {
  p.line(8 - radius, y - 1, 8 - radius + 2, y - 2, P.waterLight);
  p.line(8 + radius - 2, y - 2, 8 + radius, y - 1, P.water);
  p.line(8 - radius, y + 1, 8 - radius + 2, y + 2, P.water);
  p.line(8 - radius + 2, y + 2, 8 + radius - 2, y + 2, P.waterLight);
  p.line(8 + radius - 2, y + 2, 8 + radius, y + 1, P.water);
}

/** Four deterministic phases. Rising emotes/harvest are 16x24; ground
 * effects are 16x16. No background fill, image sources, clocks or randomness. */
export function createEffectArt(kind: string, frame = 0): PixelArt {
  const phase = Number.isFinite(frame) ? ((Math.floor(frame) % 4) + 4) % 4 : 0;
  const id = kind === 'watering' ? 'water' : kind === 'music' ? 'note' : kind;
  const tall = ['heart', 'note', 'harvest', 'sleep'].includes(id);
  const p = new Painter(16, tall ? 24 : 16);
  const rise = 3 - phase;
  switch (id) {
    case 'water':
    case 'splash':
      for (const [x, base] of [[4, 2], [8, 5], [12, 1]]) {
        const y = 2 + ((base + phase * 2) % 8);
        p.polygon([[x, y], [x + 2, y + 3], [x + 1, y + 4], [x - 1, y + 4], [x - 2, y + 3]], P.water);
        p.rect(x - 1, y + 2, 1, 2, P.waterLight);
      }
      if (id === 'splash') ripple(p, 11, 4 + (phase % 2));
      break;
    case 'ripple':
      ripple(p, 8, 3 + phase);
      if (phase > 1) ripple(p, 6, phase);
      break;
    case 'heart':
      p.polygon([[3, 8 + rise], [5, 6 + rise], [7, 6 + rise], [8, 8 + rise], [10, 6 + rise], [12, 7 + rise], [13, 9 + rise], [12, 12 + rise], [8, 16 + rise], [3, 11 + rise]], P.redDark);
      p.polygon([[4, 8 + rise], [6, 7 + rise], [8, 10 + rise], [10, 7 + rise], [12, 9 + rise], [11, 12 + rise], [8, 15 + rise], [4, 11 + rise]], P.red);
      p.rect(5, 8 + rise, 2, 1, P.redLight);
      break;
    case 'note':
      p.line(6, 15 + rise, 6, 6 + rise, P.inkSoft, 2);
      p.line(12, 13 + rise, 12, 4 + rise, P.inkSoft, 2);
      p.line(6, 6 + rise, 12, 4 + rise, P.blue, 2);
      p.ellipse(5, 16 + rise, 3, 2, P.blueDark);
      p.ellipse(11, 14 + rise, 3, 2, P.blueDark);
      p.rect(4, 15 + rise, 2, 1, P.blueLight);
      p.rect(10, 13 + rise, 2, 1, P.blueLight);
      break;
    case 'harvest':
      sparkle(p, 8, 8 + rise, 3);
      sparkle(p, 3, 15 - phase, 2);
      sparkle(p, 12, 17 - phase, 2);
      leaf(p, [7, 21 - phase], [4, 18 - phase]);
      break;
    case 'sparkle':
      sparkle(p, 8, 8, 2 + (phase % 2));
      p.rect(3 + phase, 3, 1, 1, P.creamLight);
      p.rect(12 - phase, 12, 1, 1, P.goldLight);
      break;
    case 'till':
    case 'dust':
      for (const [x, y] of [[3, 10], [7, 7], [12, 10]]) {
        const lift = (phase + x) % 3;
        p.polygon([[x - 1, y - lift], [x + 1, y - lift - 1], [x + 2, y - lift + 1], [x, y - lift + 3], [x - 1, y - lift + 2]], id === 'till' ? P.soilDark : P.pathDark);
        p.rect(x, y - lift, 1, 1, id === 'till' ? P.soilLight : P.pathLight);
      }
      p.rect(5, 13, 5 - phase, 1, P.path);
      break;
    case 'plant':
      for (const [x, y] of [[4, 4], [9, 2], [12, 6]]) {
        const fall = (phase * 2 + y) % 8;
        p.polygon([[x, fall + 2], [x + 2, fall + 3], [x + 1, fall + 5], [x - 1, fall + 4]], P.gold);
        p.rect(x, fall + 3, 1, 1, P.goldLight);
      }
      break;
    case 'sleep': {
      const y = 7 + rise;
      p.rect(5, y, 7, 2, P.blue);
      p.line(11, y + 2, 5, y + 8, P.blue, 2);
      p.rect(5, y + 8, 7, 2, P.blue);
      p.rect(5, y, 6, 1, P.blueLight);
      break;
    }
  }
  return p.finish();
}
