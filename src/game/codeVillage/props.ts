import { P, Painter, type PixelArt } from './art';

function shadow(p: Painter, cx: number, y: number, rx: number) {
  p.ellipse(cx, y, rx, 2, P.ink, 0.14);
}

/** Wooden front with a visible top plane; callers add each object's useful details. */
function box(p: Painter, x: number, y: number, w: number, h: number) {
  p.rect(x, y + 4, w, h - 4, P.woodDark);
  p.rect(x + 1, y + 5, w - 3, h - 6, P.wood);
  p.polygon([[x + 3, y], [x + w - 3, y], [x + w, y + 4], [x, y + 4]], P.woodDark);
  p.polygon([[x + 3, y + 1], [x + w - 4, y + 1], [x + w - 2, y + 3], [x + 1, y + 3]], P.woodLight);
  p.rect(x + 1, y + 4, w - 2, 1, P.creamShade);
  for (let px = x + 4; px < x + w - 2; px += 5) {
    p.rect(px, y + 5, 1, h - 6, P.woodDark);
    p.rect(px - 1, y + 6, 1, Math.max(1, h - 9), P.woodLight);
  }
  p.rect(x + 1, y + h - 2, w - 3, 1, P.woodLight);
}

function mailbox(): PixelArt {
  const p = new Painter(16, 24);
  shadow(p, 8, 22, 5);
  p.rect(6, 12, 4, 10, P.woodDark);
  p.rect(6, 13, 2, 8, P.woodLight);
  p.rect(5, 21, 6, 1, P.stone);
  p.polygon([[4, 4], [11, 4], [14, 7], [14, 13], [2, 13], [2, 7]], P.inkSoft);
  p.polygon([[5, 5], [10, 5], [12, 7], [12, 12], [3, 12], [3, 7]], P.red);
  p.rect(4, 6, 6, 1, P.redLight);
  p.rect(3, 8, 7, 4, P.redDark);
  p.rect(4, 8, 5, 3, P.red);
  p.rect(5, 9, 3, 1, P.ink);
  p.rect(11, 8, 1, 3, P.goldLight);
  p.rect(13, 3, 1, 7, P.woodDark);
  p.rect(11, 3, 3, 2, P.gold);
  return p.finish();
}

function board(): PixelArt {
  const p = new Painter(32, 32);
  shadow(p, 16, 29, 13);
  for (const x of [5, 24]) {
    p.rect(x, 13, 3, 17, P.woodDark);
    p.rect(x, 14, 1, 15, P.woodLight);
    p.rect(x - 1, 29, 5, 1, P.stoneDark);
  }
  p.rect(4, 9, 24, 16, P.woodDark);
  p.rect(6, 10, 20, 13, P.wood);
  p.rect(6, 11, 19, 1, P.woodLight);
  p.rect(6, 21, 20, 1, P.woodDark);
  p.polygon([[8, 4], [24, 4], [30, 9], [2, 9]], P.woodDark);
  p.polygon([[9, 4], [23, 4], [28, 7], [4, 7]], P.roof);
  p.rect(8, 4, 16, 1, P.roofLight);
  p.rect(3, 8, 26, 1, P.creamShade);
  p.rect(8, 12, 8, 9, P.creamShade);
  p.rect(8, 12, 7, 8, P.creamLight);
  p.rect(10, 12, 1, 1, P.red);
  p.rect(9, 15, 4, 1, P.wood);
  p.rect(9, 17, 3, 1, P.wood);
  p.rect(18, 13, 6, 7, P.cream);
  p.rect(20, 13, 1, 1, P.blueDark);
  p.rect(19, 16, 3, 2, P.leaf);
  return p.finish();
}

function shippingBox(): PixelArt {
  const p = new Painter(32, 32);
  shadow(p, 16, 29, 14);
  box(p, 3, 10, 26, 19);
  p.rect(8, 12, 15, 1, P.woodDark);
  p.rect(9, 11, 13, 1, P.creamShade);
  for (const x of [6, 24]) {
    p.rect(x, 15, 2, 12, P.stoneDark);
    p.rect(x, 16, 1, 2, P.stoneLight);
    p.rect(x, 24, 1, 1, P.stoneLight);
  }
  p.rect(12, 17, 8, 7, P.woodDark);
  p.rect(12, 17, 7, 6, P.cream);
  p.rect(15, 19, 1, 3, P.leafDark);
  p.rect(13, 18, 2, 2, P.leaf);
  p.rect(16, 18, 2, 1, P.leaf);
  return p.finish();
}

function oldBell(): PixelArt {
  const p = new Painter(32, 32);
  shadow(p, 16, 29, 13);
  p.rect(4, 28, 24, 2, P.stoneDark);
  p.rect(5, 27, 22, 2, P.stone);
  p.rect(6, 27, 19, 1, P.stoneLight);
  for (const x of [6, 24]) {
    p.rect(x, 7, 3, 21, P.woodDark);
    p.rect(x, 8, 1, 18, P.woodLight);
    p.rect(x, 13, 2, 1, P.creamShade);
  }
  p.polygon([[10, 3], [23, 3], [30, 9], [2, 9]], P.woodDark);
  p.polygon([[10, 3], [22, 3], [27, 7], [5, 7]], P.roof);
  p.rect(10, 3, 12, 1, P.roofLight);
  p.rect(4, 8, 24, 1, P.creamShade);
  p.rect(15, 9, 2, 4, P.woodDark);
  p.polygon([[14, 12], [18, 12], [20, 15], [20, 19], [23, 22], [9, 22], [12, 19], [12, 15]], P.woodDark);
  p.polygon([[14, 13], [17, 13], [19, 16], [19, 19], [21, 21], [11, 21], [13, 18], [13, 15]], P.gold);
  p.rect(14, 14, 2, 5, P.goldLight);
  p.rect(17, 17, 2, 2, P.roof);
  p.rect(10, 21, 12, 1, P.goldLight);
  p.rect(15, 22, 3, 2, P.woodDark);
  p.rect(16, 24, 1, 3, P.creamShade);
  return p.finish();
}

function travelSign(): PixelArt {
  const p = new Painter(16, 16);
  shadow(p, 8, 14, 5);
  p.rect(7, 2, 3, 13, P.woodDark);
  p.rect(7, 3, 1, 11, P.woodLight);
  p.polygon([[2, 3], [12, 3], [15, 5], [12, 7], [2, 7]], P.woodDark);
  p.rect(3, 4, 9, 2, P.woodLight);
  p.rect(4, 5, 4, 1, P.creamLight);
  p.polygon([[4, 8], [13, 8], [13, 12], [4, 12], [1, 10]], P.woodDark);
  p.rect(4, 9, 8, 2, P.wood);
  p.rect(8, 9, 3, 1, P.creamShade);
  return p.finish();
}

function fencePost(p: Painter, x: number, y: number, h: number) {
  p.rect(x, y + 1, 3, h - 1, P.woodDark);
  p.rect(x, y + 1, 1, h - 2, P.woodLight);
  p.rect(x, y, 2, 1, P.creamShade);
  p.rect(x + 1, y + h - 3, 1, 1, P.inkSoft);
}

// NESW bits also describe corners and T-junctions in player-edited enclosures.
const fenceNeighbors = [[0, -1, 1], [1, 0, 2], [0, 1, 4], [-1, 0, 8]] as const;

export function getVillageFenceJoint(pieces: readonly { x: number; y: number }[], x: number, y: number, gate = false): string {
  let mask = 0;
  for (const [dx, dy, bit] of fenceNeighbors) {
    if (pieces.some(piece => piece.x === x + dx && piece.y === y + dy)) mask |= bit;
  }
  if (gate && (mask === 0 || mask === 10)) return 'ranch-gate';
  return `fence-${gate ? 'gate' : 'joint'}-${mask}`;
}

function fence(mask: number, gate = false): PixelArt {
  const p = new Painter(16, 16);
  p.rect(6, 14, 6, 1, P.ink, 0.12);
  if (mask & 5) {
    const top = mask & 1 ? 0 : 8;
    const bottom = mask & 4 ? 16 : 8;
    p.rect(7, top, 3, bottom - top, P.woodDark);
    p.rect(7, top, 1, bottom - top, P.woodLight);
  }
  if (mask & 10) {
    const left = mask & 8 ? 0 : 8;
    const right = mask & 2 ? 16 : 8;
    for (const y of [5, 10]) {
      p.rect(left, y, right - left, 3, P.woodDark);
      p.rect(left, y, right - left, 1, P.woodLight);
      p.rect(left, y + 1, right - left, 1, P.wood);
    }
  }
  if (gate && !(mask & 10)) {
    // Seen edge-on, the gate has two short uprights and a brass hinge.
    fencePost(p, 6, 1, 5);
    fencePost(p, 6, 9, 5);
    p.rect(8, 6, 2, 3, P.wood);
    p.rect(9, 7, 2, 1, P.goldLight);
  } else if (gate) {
    p.rect(3, 4, 10, 1, P.woodLight);
    p.line(3, 11, 12, 6, P.woodDark);
    p.line(3, 10, 12, 5, P.creamShade);
    p.rect(11, 7, 2, 2, P.stoneDark);
    fencePost(p, 1, 2, 13);
    fencePost(p, 12, 2, 13);
  } else {
    fencePost(p, 6, 2, 13);
  }
  return p.finish();
}

function islandFencePost(): PixelArt {
  const p = new Painter(3,9);
  p.rect(0,1,3,7,P.woodDark);
  p.rect(0,1,1,6,P.woodLight);
  p.rect(1,1,1,8,P.wood);
  p.rect(1,0,1,1,P.creamShade);
  p.rect(1,3,1,1,P.inkSoft);
  p.rect(1,6,1,1,P.woodDark);
  return p.finish();
}

function islandRail(east: boolean): PixelArt {
  const p = new Painter(16,17);
  for (const y of [2,6]) {
    const start = east ? y : y+7, end = east ? y+7 : y;
    p.line(0,start+1,15,end+1,P.woodDark);
    p.line(0,start,15,end,east ? P.woodLight : P.wood);
    p.rect(3,east ? start+1 : start-1,1,1,east ? P.creamShade : P.woodLight);
  }
  return p.finish();
}

function islandGate(): PixelArt {
  const p = new Painter(16,21);
  // The closed gate occupies half a cell on both sides of its logical centre.
  // Parallel ledges slope down to the right, with daylight between the slats.
  p.line(1,12,14,18,P.inkSoft);
  p.line(2,6,13,11,P.woodDark,2);
  p.line(2,5,13,10,P.woodLight);
  p.line(2,11,13,16,P.woodDark,2);
  p.line(2,10,13,15,P.woodLight);
  p.line(3,11,12,10,P.woodDark);
  p.line(3,10,12,9,P.creamShade);
  p.stamp(islandFencePost(),0,4);
  p.stamp(islandFencePost(),13,11);
  p.rect(2,6,2,1,P.stoneDark);
  p.rect(2,10,2,1,P.stoneDark);
  p.rect(12,10,2,1,P.goldLight);
  return p.finish();
}

function bed(): PixelArt {
  const p = new Painter(32, 48);
  shadow(p, 16, 45, 13);
  p.rect(4, 5, 24, 39, P.woodDark);
  p.rect(5, 6, 21, 36, P.wood);
  p.rect(7, 12, 18, 28, P.creamShade);
  p.rect(7, 12, 17, 26, P.creamLight);
  p.rect(7, 20, 18, 19, P.blueDark);
  p.rect(7, 20, 16, 17, P.blue);
  p.rect(7, 20, 16, 3, P.blueLight);
  p.rect(9, 14, 14, 6, P.creamShade);
  p.rect(9, 13, 13, 6, P.cream);
  p.rect(10, 13, 11, 4, P.creamLight);
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      const x = 9 + col * 5, y = 25 + row * 4;
      p.rect(x, y, 3, 2, (row + col) % 2 ? P.blueLight : P.creamShade);
      p.rect(x + 1, y, 1, 1, P.creamLight);
    }
  }
  for (const y of [5, 39]) {
    p.rect(4, y, 24, 3, P.woodDark);
    p.rect(5, y, 22, 1, P.woodLight);
    p.rect(6, y + 1, 19, 1, P.wood);
  }
  for (const x of [4, 25]) {
    p.rect(x, 3, 3, 10, P.woodDark);
    p.rect(x, 3, 2, 1, P.creamShade);
    p.rect(x, 39, 3, 6, P.woodDark);
    p.rect(x, 39, 1, 5, P.woodLight);
  }
  return p.finish();
}

function counter(): PixelArt {
  const p = new Painter(32, 32);
  shadow(p, 16, 29, 14);
  box(p, 3, 9, 26, 20);
  p.rect(2, 11, 28, 4, P.woodDark);
  p.rect(3, 11, 26, 2, P.creamShade);
  p.rect(4, 11, 24, 1, P.cream);
  p.rect(6, 17, 8, 7, P.woodDark);
  p.rect(7, 18, 6, 5, P.wood);
  p.rect(18, 17, 8, 7, P.woodDark);
  p.rect(19, 18, 6, 5, P.wood);
  p.rect(11, 19, 1, 1, P.gold);
  p.rect(20, 19, 1, 1, P.gold);
  p.rect(8, 7, 6, 3, P.creamLight);
  p.rect(9, 8, 4, 1, P.creamShade);
  p.rect(23, 7, 3, 4, P.blueDark);
  p.rect(23, 7, 2, 1, P.blueLight);
  return p.finish();
}

function shelf(): PixelArt {
  const p = new Painter(32, 32);
  shadow(p, 16, 29, 13);
  p.rect(4, 4, 24, 25, P.woodDark);
  p.rect(6, 6, 20, 21, P.inkSoft);
  p.rect(6, 7, 19, 18, P.woodDark);
  p.rect(4, 3, 24, 3, P.wood);
  p.rect(5, 3, 21, 1, P.woodLight);
  p.rect(5, 6, 1, 21, P.woodLight);
  for (const y of [15, 25]) {
    p.rect(6, y, 20, 3, P.wood);
    p.rect(6, y, 20, 1, P.woodLight);
  }
  for (let i = 0; i < 4; i++) {
    const x = 8 + i * 3, y = 8 + i % 2;
    p.rect(x, y, 2, 15 - y, [P.red, P.blue, P.roof, P.creamShade][i]);
    p.rect(x, y + 1, 1, 1, P.creamLight);
  }
  p.rect(22, 10, 3, 5, P.cream);
  p.rect(22, 9, 3, 1, P.woodLight);
  p.rect(8, 20, 7, 5, P.creamShade);
  p.rect(9, 19, 5, 2, P.cream);
  p.rect(11, 21, 1, 3, P.wood);
  p.rect(20, 19, 4, 6, P.blue);
  p.rect(21, 18, 2, 2, P.blueLight);
  return p.finish();
}

function table(): PixelArt {
  const p = new Painter(32, 32);
  shadow(p, 16, 29, 13);
  for (const x of [6, 23]) {
    p.rect(x, 16, 3, 13, P.woodDark);
    p.rect(x, 17, 1, 11, P.woodLight);
  }
  p.rect(8, 24, 15, 2, P.woodDark);
  p.polygon([[6, 7], [25, 7], [29, 11], [29, 19], [3, 19], [3, 11]], P.woodDark);
  p.polygon([[7, 8], [24, 8], [28, 11], [28, 16], [4, 16], [4, 11]], P.woodLight);
  p.rect(4, 17, 24, 1, P.wood);
  p.rect(7, 8, 17, 1, P.creamShade);
  p.rect(5, 12, 22, 1, P.wood);
  p.rect(10, 14, 3, 1, P.creamShade);
  p.rect(19, 10, 2, 1, P.wood);
  p.ellipse(16, 12, 4, 2, P.creamShade);
  p.rect(13, 11, 6, 2, P.creamLight);
  p.rect(15, 11, 3, 1, P.redLight);
  return p.finish();
}

function hearth(stove: boolean): PixelArt {
  const p = new Painter(24, 32);
  shadow(p, 12, 29, 11);
  p.rect(8, 2, 8, 12, P.stoneDark);
  p.rect(9, 2, 5, 11, stove ? P.inkSoft : P.stone);
  p.rect(9, 3, 1, 9, P.stoneLight);
  p.rect(3, 12, 18, 16, P.stoneDark);
  p.rect(4, 13, 15, 13, stove ? P.inkSoft : P.stone);
  p.rect(2, 11, 20, 3, P.stoneDark);
  p.rect(3, 11, 18, 1, P.stoneLight);
  p.rect(2, 27, 20, 3, P.stoneDark);
  p.rect(3, 27, 18, 1, P.stoneLight);
  p.rect(7, 17, 10, 10, P.ink);
  if (stove) {
    p.rect(7, 17, 10, 1, P.stone);
    p.rect(7, 17, 1, 9, P.stone);
    p.rect(16, 19, 2, 2, P.gold);
    for (let x = 9; x < 15; x += 2) p.rect(x, 20, 1, 4, P.redDark);
    p.rect(6, 10, 6, 1, P.ink);
    p.rect(15, 10, 4, 1, P.ink);
  } else {
    p.rect(5, 15, 3, 2, P.stoneLight);
    p.rect(16, 15, 3, 2, P.stone);
    p.rect(4, 21, 2, 1, P.stoneDark);
    p.rect(18, 23, 2, 1, P.stoneDark);
    p.rect(8, 25, 8, 1, P.wood);
    p.polygon([[9, 25], [9, 22], [11, 23], [12, 19], [14, 22], [15, 25]], P.red);
    p.polygon([[10, 25], [12, 21], [13, 24], [14, 25]], P.gold);
    p.rect(11, 24, 2, 1, P.goldLight);
  }
  return p.finish();
}

function chest(crate: boolean): PixelArt {
  const p = new Painter(24, 24);
  shadow(p, 12, 21, 11);
  box(p, 3, 6, 18, 15);
  if (crate) {
    p.rect(4, 11, 16, 2, P.creamShade);
    p.rect(4, 18, 16, 2, P.woodLight);
    p.line(5, 13, 18, 18, P.woodDark);
    p.line(5, 12, 18, 17, P.woodLight);
    p.rect(5, 12, 1, 1, P.inkSoft);
    p.rect(18, 18, 1, 1, P.inkSoft);
  } else {
    p.polygon([[6, 5], [17, 5], [21, 9], [21, 13], [3, 13], [3, 9]], P.woodDark);
    p.polygon([[6, 6], [17, 6], [19, 9], [19, 12], [4, 12], [4, 9]], P.wood);
    p.rect(6, 6, 11, 1, P.woodLight);
    p.rect(5, 9, 13, 1, P.creamShade);
    for (const x of [6, 16]) {
      p.rect(x, 7, 2, 13, P.stoneDark);
      p.rect(x, 8, 1, 3, P.stoneLight);
    }
    p.rect(10, 12, 4, 5, P.woodDark);
    p.rect(11, 12, 2, 4, P.gold);
    p.rect(11, 13, 1, 1, P.goldLight);
    p.rect(12, 14, 1, 1, P.inkSoft);
  }
  return p.finish();
}

function flowers(): PixelArt {
  const p = new Painter(16, 16);
  p.ellipse(8, 13, 6, 1, P.leafDark, 0.13);
  for (const [x, y, petal] of [[4, 6, P.creamLight], [9, 4, P.redLight], [12, 8, P.goldLight]] as const) {
    p.rect(x, y + 2, 1, 12 - y, P.leafDark);
    p.rect(x - 2, y + 5, 2, 1, P.leaf);
    p.rect(x + 1, y + 4, 2, 1, P.leafLight);
    p.rect(x - 1, y, 3, 3, petal);
    p.rect(x, y - 1, 1, 5, petal);
    p.rect(x - 2, y + 1, 5, 1, petal);
    p.rect(x, y + 1, 1, 1, P.gold);
  }
  p.rect(5, 12, 2, 1, P.leafLight);
  p.rect(10, 13, 2, 1, P.leaf);
  return p.finish();
}

/** All dimensions are native art pixels; contact shadows are included in bounds. */
export function createPropArt(kind: string): PixelArt {
  const joint = /^fence-(joint|gate)-([0-9]|1[0-5])$/.exec(kind);
  if (joint) return fence(Number(joint[2]), joint[1] === 'gate');
  switch (kind) {
    case 'mailbox': return mailbox();
    case 'board': return board();
    case 'shipping-box': return shippingBox();
    case 'old-bell': return oldBell();
    case 'travel-sign': return travelSign();
    case 'iso-post': return islandFencePost();
    case 'iso-rail-east': return islandRail(true);
    case 'iso-rail-south': return islandRail(false);
    case 'iso-gate': return islandGate();
    case 'fence-horizontal': return fence(10);
    case 'fence-vertical': return fence(5);
    case 'ranch-gate': return fence(10, true);
    case 'bed': return bed();
    case 'counter': return counter();
    case 'shelf': return shelf();
    case 'table': return table();
    case 'hearth': return hearth(false);
    case 'stove': return hearth(true);
    case 'chest': return chest(false);
    case 'crate': return chest(true);
    case 'flowers': return flowers();
    default: throw new RangeError(`Unknown code village prop: ${kind}`);
  }
}
