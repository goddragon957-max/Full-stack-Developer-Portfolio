import { P, Painter, type PixelArt } from './art';

type Direction = 'up' | 'down' | 'left' | 'right';
type Point = readonly [number, number];
type Limb = readonly [knee: Point, foot: Point];
type Gait = { legs: readonly [Limb, Limb]; arms: readonly [Limb, Limb] };
type Clothes = {
  shirt: number; light: number; dark: number; apron: number;
  hair: number; hat: number; hatLight: number; style: 'straw' | 'cap' | 'hair';
};

const clothes: Record<string, Clothes> = {
  player: { shirt: P.blue, light: P.blueLight, dark: P.blueDark, apron: P.leaf, hair: P.hair, hat: P.gold, hatLight: P.goldLight, style: 'straw' },
  hana: { shirt: P.cream, light: P.creamLight, dark: P.creamShade, apron: P.leaf, hair: P.redDark, hat: P.leaf, hatLight: P.leafLight, style: 'cap' },
  lumi: { shirt: P.red, light: P.redLight, dark: P.redDark, apron: P.cream, hair: P.wood, hat: P.gold, hatLight: P.goldLight, style: 'hair' },
  jun: { shirt: P.blueDark, light: P.blue, dark: P.inkSoft, apron: P.wood, hair: P.inkSoft, hat: P.wood, hatLight: P.woodLight, style: 'cap' },
  sera: { shirt: P.water, light: P.waterLight, dark: P.waterDark, apron: P.creamLight, hair: P.hair, hat: P.cream, hatLight: P.creamLight, style: 'hair' },
  doyun: { shirt: P.roof, light: P.roofLight, dark: P.roofDark, apron: P.stone, hair: P.stoneDark, hat: P.roofDark, hatLight: P.roofLight, style: 'cap' },
};

// Explicit contact A, passing A, contact B, passing B. Each pair keeps the
// support boot retreats as the body advances; the other knee clears the ground. Idle is
// authored separately. Head, torso, shoulder and hip anchors never move.
const frontGaits: readonly Gait[] = [
  { legs: [[[8, 26], [8, 28]], [[14, 24], [14, 26]]], arms: [[[6, 17], [6, 19]], [[17, 20], [17, 22]]] },
  { legs: [[[8, 24], [8, 24]], [[13, 24], [11, 23]]], arms: [[[7, 18], [7, 20]], [[17, 18], [17, 21]]] },
  { legs: [[[9, 24], [8, 26]], [[14, 26], [14, 28]]], arms: [[[5, 20], [5, 22]], [[17, 17], [17, 19]]] },
  { legs: [[[10, 24], [11, 23]], [[14, 24], [14, 24]]], arms: [[[6, 18], [6, 21]], [[16, 18], [16, 20]]] },
  { legs: [[[9, 26], [9, 28]], [[14, 26], [14, 28]]], arms: [[[6, 19], [7, 22]], [[17, 19], [16, 22]]] },
];
const sideGaits: readonly Gait[] = [
  { legs: [[[9, 24], [6, 25]], [[15, 25], [16, 28]]], arms: [[[15, 18], [17, 19]], [[7, 19], [6, 21]]] },
  { legs: [[[9, 25], [11, 25]], [[12, 25], [12, 28]]], arms: [[[14, 18], [15, 21]], [[10, 19], [8, 21]]] },
  { legs: [[[14, 25], [15, 28]], [[8, 24], [5, 25]]], arms: [[[8, 18], [6, 20]], [[15, 19], [18, 21]]] },
  { legs: [[[11, 25], [11, 28]], [[9, 25], [10, 25]]], arms: [[[10, 18], [9, 20]], [[13, 19], [15, 22]]] },
  { legs: [[[10, 26], [10, 28]], [[13, 26], [13, 28]]], arms: [[[11, 19], [12, 21]], [[12, 19], [13, 22]]] },
];

function cycle(frame: number, length: number): number {
  return Number.isFinite(frame) ? ((Math.floor(frame) % length) + length) % length : 0;
}

function walkGait(direction:Direction,phase:number):Gait {
  const gaits=direction==='right'?sideGaits:frontGaits;
  const pose=(index:number):Gait=>{
    const gait=gaits[index];
    if(direction!=='up')return gait;
    const support=index<2?0:1;
    return {...gait,legs:gait.legs.map((limb,i)=>{
      const y=i===support?(index%2===0?24:28):23;
      return [[limb[0][0],Math.min(26,y)], [limb[1][0],y]] as Limb;
    }) as unknown as readonly [Limb,Limb]};
  };
  const index=Math.floor(phase),fraction=phase-index,a=pose(index),b=pose((index+1)%4);
  const blend=(first:readonly [Limb,Limb],second:readonly [Limb,Limb])=>first.map((limb,i)=>limb.map((point,j)=>[
    point[0]+(second[i][j][0]-point[0])*fraction,point[1]+(second[i][j][1]-point[1])*fraction,
  ] as Point) as unknown as Limb) as unknown as readonly [Limb,Limb];
  return {legs:blend(a.legs,b.legs),arms:blend(a.arms,b.arms)};
}

function leg(p: Painter, hip: Point, limb: Limb, offset: number, far: boolean) {
  const [knee, foot] = limb;
  const pants = far ? P.blueDark : P.blue;
  p.line(hip[0] + offset, hip[1], knee[0] + offset, knee[1], P.inkSoft, 3);
  p.line(knee[0] + offset, knee[1], foot[0] + offset, foot[1], P.inkSoft, 3);
  p.line(hip[0] + offset + 1, hip[1], knee[0] + offset + 1, knee[1], pants);
  p.line(knee[0] + offset + 1, knee[1], foot[0] + offset + 1, foot[1], pants);
  const [x, y] = [foot[0] + offset, foot[1]];
  p.polygon([[x - 1, y], [x + 2, y], [x + 4, y + 1], [x + 4, y + 3], [x - 1, y + 3]], P.ink);
  p.rect(x, y, 2, 1, far ? P.woodDark : P.wood);
}

function arm(p: Painter, shoulder: Point, limb: Limb, offset: number, c: Clothes, far: boolean) {
  const [elbow, hand] = limb;
  p.line(shoulder[0] + offset, shoulder[1], elbow[0] + offset, elbow[1], P.inkSoft, 3);
  p.line(elbow[0] + offset, elbow[1], hand[0] + offset, hand[1], P.inkSoft, 3);
  p.line(shoulder[0] + offset + 1, shoulder[1], elbow[0] + offset + 1, elbow[1], far ? c.dark : c.shirt);
  p.line(elbow[0] + offset + 1, elbow[1] + 1, hand[0] + offset + 1, hand[1], P.skin);
  p.rect(hand[0] + offset, hand[1], 2, 2, far ? P.skinShade : P.skinLight);
}

function head(p: Painter, c: Clothes, direction: Direction, offset: number) {
  const side = direction === 'right';
  const back = direction === 'up';
  const poly = (points: readonly Point[], color: number) => p.polygon(points.map(([x, y]) => [x + offset, y] as const), color);
  // Short locks and a small cap, with a neck visible below the jaw.
  poly([[8, 6], [14, 5], [17, 8], [17, 14], [15, 16], [8, 15], [6, 12], [6, 8]], P.ink);
  poly([[8, 7], [14, 6], [16, 9], [16, 14], [14, 15], [8, 14], [7, 11]], c.hair);
  if (c === clothes.hana) {
    poly([[7, 10], [9, 11], [8, 16], [6, 18], [5, 17], [6, 14]], c.hair);
    p.rect(6 + offset, 14, 2, 1, P.red);
  }
  p.rect(10 + offset, 13, 4, 3, P.skinShade);
  if (!back) {
    poly(side
      ? [[11, 8], [15, 8], [16, 10], [18, 11], [17, 12], [16, 12], [16, 14], [12, 15], [10, 13], [10, 10]]
      : [[8, 8], [15, 8], [16, 10], [15, 14], [12, 15], [9, 14], [8, 12]], P.skin);
    p.rect((side ? 12 : 9) + offset, 9, 3, 3, P.skinLight);
    p.rect((side ? 15 : 9) + offset, 10, 1, 2, P.ink);
    if (!side) p.rect(14 + offset, 10, 1, 2, P.ink);
    p.rect((side ? 14 : 11) + offset, 13, 2, 1, P.skinShade);
    p.rect((side ? 9 : 7) + offset, 10, 2, 2, P.skin);
  } else {
    p.rect(8 + offset, 8, 2, 5, c.hair);
    p.rect(14 + offset, 9, 2, 5, P.inkSoft);
  }
  if (c.style === 'straw') {
    poly([[6, 4], [8, 2], [14, 2], [17, 4], [17, 7], [20, 8], [20, 9], [17, 10], [5, 10], [3, 9], [3, 8], [6, 7]], P.inkSoft);
    poly([[7, 4], [9, 3], [14, 3], [16, 5], [16, 7], [7, 7]], c.hat);
    p.rect(8 + offset, 3, 5, 1, c.hatLight);
    p.rect(7 + offset, 6, 9, 2, P.wood);
    p.rect(4 + offset, 8, 15, 1, c.hat);
    p.rect(6 + offset, 8, 8, 1, c.hatLight);
    p.rect(9 + offset, 4, 1, 1, c.hatLight);
    p.rect(12 + offset, 5, 1, 1, c.hatLight);
  } else if (c.style === 'cap') {
    poly([[7, 7], [7, 5], [9, 3], [14, 3], [16, 5], [17, 7], [19, 7], [19, 9], [7, 9]], P.inkSoft);
    poly([[8, 7], [8, 5], [10, 4], [14, 4], [16, 6], [16, 8], [8, 8]], c.hat);
    p.rect(9 + offset, 4, 4, 1, c.hatLight);
    p.rect((side ? 14 : 8) + offset, 8, side ? 5 : 10, 1, c.hat);
    p.rect(12 + offset, 5, 1, 1, c.hatLight);
  } else {
    poly([[7, 8], [7, 6], [9, 4], [14, 4], [16, 6], [17, 9], [14, 8], [12, 7], [10, 9]], c.hair);
    p.rect(9 + offset, 5, 4, 1, c === clothes.sera ? P.wood : P.woodLight);
    p.rect(8 + offset, 6, 2, 1, P.wood);
  }
}

type ToolPose = { grip: Point; tip: Point };
function toolPose(direction: Direction, action: string, phase: number): ToolPose {
  if (action.startsWith('fish-')) {
    const tips: readonly Point[] = [[20, 3], [26, 5], [29, 9], [28, 6]];
    return { grip: [22, direction === 'up' ? 15 : 20], tip: tips[phase] };
  }
  if (action === 'water') return { grip: [21, direction === 'up' ? 13 : 18 + (phase % 2)], tip: [29, 22] };
  const tips: readonly Point[] = direction === 'up'
    ? [[19, 3], [25, 3], [28, 8], [25, 5]]
    : [[22, 3], [28, 12], [27, 26], [26, 21]];
  return { grip: [21, direction === 'up' ? 13 : [14, 17, 20, 18][phase]], tip: tips[phase] };
}

function drawTool(p: Painter, action: string, pose: ToolPose, phase: number) {
  const [x, y] = pose.grip;
  const [tx, ty] = pose.tip;
  if (action === 'water') {
    // Open handle, rounded can, diagonal spout and perforated rose.
    p.line(x - 2, y, x - 2, y + 4, P.inkSoft);
    p.line(x - 2, y, x + 3, y, P.inkSoft);
    p.line(x - 2, y + 4, x + 2, y + 4, P.inkSoft);
    p.polygon([[x, y + 2], [x + 5, y + 2], [x + 6, y + 4], [x + 5, y + 8], [x, y + 8], [x - 1, y + 6]], P.inkSoft);
    p.rect(x, y + 3, 5, 4, P.blue);
    p.rect(x, y + 3, 2, 3, P.blueLight);
    p.line(x + 5, y + 4, x + 8, y + 2, P.blueDark, 2);
    p.line(x + 7, y + 1, x + 9, y + 3, P.stoneLight);
    if (phase > 0) {
      p.rect(x + 8, y + 5, 1, 2, P.waterLight);
      p.rect(x + 9, y + 8, 1, 2, P.water);
    }
    return;
  }
  p.line(x - 3, y + 3, tx, ty, P.inkSoft, 2);
  p.line(x - 2, y + 3, tx, ty, P.woodLight);
  if (action === 'hoe') {
    p.polygon([[tx - 3, ty], [tx + 3, ty], [tx + 3, ty + 4], [tx - 1, ty + 4], [tx - 3, ty + 2]], P.ink);
    p.rect(tx - 2, ty + 1, 4, 2, P.stone);
    p.rect(tx - 2, ty + 1, 4, 1, P.stoneLight);
  } else if (action === 'pickaxe') {
    p.polygon([[tx - 5, ty + 3], [tx - 3, ty], [tx, ty - 1], [tx + 3, ty], [tx + 4, ty + 3], [tx + 1, ty + 2], [tx - 2, ty + 2]], P.inkSoft);
    p.line(tx - 3, ty + 1, tx + 2, ty + 1, P.stoneLight);
    p.rect(tx - 4, ty + 2, 1, 1, P.stone);
    p.rect(tx, ty, 1, 3, P.woodDark);
  } else {
    p.rect(x - 2, y + 2, 3, 3, P.inkSoft);
    p.rect(x - 1, y + 2, 1, 2, P.gold);
    const lineY = action === 'fish-reel' ? 22 - phase : 25 + (phase % 2);
    p.line(tx, ty + 1, 30, ty + 5, P.creamLight);
    p.line(30, ty + 5, 30, lineY, P.creamLight);
    p.rect(29, lineY, 2, 2, P.red);
    if (action === 'fish-reel') {
      p.polygon([[28, lineY + 2], [30, lineY + 3], [30, lineY + 6], [28, lineY + 7], [26, lineY + 5]], P.water);
      p.rect(28, lineY + 3, 1, 2, P.waterLight);
      p.rect(29, lineY + 3, 1, 1, P.ink);
    }
  }
}

/** Native24x32; fractional phases add cached in-betweens without scaling bodies.
 * A support boot retreats four art pixels per authored phase (eight world px).
 * Callers select idle whenever actual movement stops.
 */
export function createActorArt(kind: string, direction: Direction, frame: number | 'idle', action?: string): PixelArt {
  const c = Object.prototype.hasOwnProperty.call(clothes, kind.toLowerCase()) ? clothes[kind.toLowerCase()] : clothes.player;
  const requestedAction = action === 'watering-can' ? 'water' : action;
  const tool = ['hoe', 'water', 'pickaxe', 'fish-cast', 'fish-reel'].includes(requestedAction ?? '') ? requestedAction : undefined;
  const p = new Painter(tool ? 32 : 24, 32);
  const offset = tool ? 4 : 0;
  const facing = direction === 'left' ? 'right' : direction;
  const side = facing === 'right';
  const index = frame === 'idle' || !Number.isFinite(frame) ? 4 : cycle(frame, 4);
  const walkPhase=Number.isFinite(frame)?((Number(frame)%4)+4)%4:0;
  const gait = tool || index===4 ? (side ? sideGaits : frontGaits)[4] : walkGait(facing,walkPhase);
  const phase = index === 4 ? 0 : index;
  const pose = tool ? toolPose(facing, tool, phase) : undefined;
  if (tool && pose && facing === 'up') drawTool(p, tool, pose, phase);
  leg(p, [side ? 10 : 9, 22], gait.legs[0], offset, true);
  leg(p, [side ? 12 : 14, 22], gait.legs[1], offset, false);
  const arms: readonly [Limb, Limb] = pose
    ? [[[16, 17], [pose.grip[0] - offset - 2, pose.grip[1] + 1]], [[17, 18], [pose.grip[0] - offset, pose.grip[1]]]]
    : gait.arms;
  arm(p, [side ? 11 : 8, 16], arms[0], offset, c, true);
  p.polygon([[9 + offset, 14], [14 + offset, 14], [17 + offset, 17], [16 + offset, 23], [8 + offset, 23], [7 + offset, 17]], P.inkSoft);
  p.polygon([[9 + offset, 15], [14 + offset, 15], [16 + offset, 17], [15 + offset, 22], [9 + offset, 22], [8 + offset, 17]], c.shirt);
  p.rect(9 + offset, 16, 2, 4, c.light);
  p.rect(14 + offset, 18, 2, 4, c.dark);
  if (facing === 'up') {
    p.line(9 + offset, 15, 13 + offset, 21, c.apron);
    p.line(14 + offset, 15, 10 + offset, 21, c.apron);
    p.rect(9 + offset, 21, 6, 1, c.apron);
  } else {
    p.rect((side ? 13 : 10) + offset, 17, side ? 3 : 5, 5, c.apron);
    p.rect((side ? 13 : 10) + offset, 15, 1, 4, c.apron);
    if (!side) p.rect(14 + offset, 15, 1, 4, c.apron);
    p.rect(12 + offset, 19, 2, 1, P.creamShade);
    p.rect(10 + offset, 17, 1, 1, P.gold);
  }
  arm(p, [side ? 12 : 16, 16], arms[1], offset, c, false);
  head(p, c, facing, offset);
  if (tool && pose && facing !== 'up') drawTool(p, tool, pose, phase);
  if (pose) p.rect(pose.grip[0], pose.grip[1], 2, 2, P.skinLight);
  if (direction !== 'left') return p.finish();
  const mirrored = new Painter(p.width, p.height);
  for (const [x, y, w, h, color, alpha] of p.rects) mirrored.rect(p.width - x - w, y, w, h, color, alpha);
  return mirrored.finish();
}

function heart(p: Painter, x: number, y: number) {
  p.polygon([[x, y + 1], [x + 1, y], [x + 3, y + 1], [x + 4, y], [x + 5, y + 1], [x + 5, y + 3], [x + 3, y + 5], [x, y + 2]], P.red);
  p.rect(x + 1, y + 1, 1, 1, P.redLight);
}

function chicken(p: Painter, state: string, phase: number) {
  const asleep = state === 'sleeping';
  const walking = state === 'walk';
  const lift = walking ? phase : 0;
  if (!asleep) {
    p.line(6, 11, 5 + lift, 13, P.woodDark);
    p.line(10, 11, 10 - lift, 13 - lift, P.woodDark);
    p.rect(4 + lift, 13, 3, 1, P.gold);
    p.rect(9 - lift, 13 - lift, 3, 1, P.gold);
  }
  p.polygon([[2, 10], [1, 5], [3, 6], [4, 4], [6, 8], [6, 11]], P.inkSoft);
  p.line(2, 6, 4, 10, P.creamLight);
  p.ellipse(7, asleep ? 11 : 9, 5, asleep ? 2 : 3, P.inkSoft);
  p.ellipse(7, asleep ? 10 : 8, 4, 2, P.white);
  p.polygon([[4, 8], [8, 7], [10, 9], [8, 11], [5, 11]], P.cream);
  p.line(5, 9, 8, 10, P.creamShade);
  const y = asleep ? 9 : 5;
  p.polygon([[9, y], [11, y - 1], [13, y], [14, y + 3], [12, y + 5], [9, y + 4]], P.inkSoft);
  p.polygon([[10, y], [12, y], [13, y + 2], [12, y + 4], [10, y + 4]], P.white);
  p.rect(10, y - 2, 1, 2, P.red);
  p.rect(12, y - 2, 1, 2, P.redLight);
  p.polygon([[13, y + 2], [15, y + 3], [13, y + 4]], P.gold);
  p.rect(12, y + 4, 1, 1, P.red);
  if (asleep || state === 'happy') p.line(11, y + 2, 12, y + 2, P.ink);
  else p.rect(12, y + 1, 1, 1, P.ink);
  if (state === 'happy') heart(p, 4, 1);
  if (asleep) { p.rect(3, 2, 3, 1, P.blueLight); p.rect(4, 3, 1, 1, P.blueLight); p.rect(3, 4, 3, 1, P.blueLight); }
  if (state === 'product-ready') {
    p.ellipse(3, 12, 2, 2, P.creamShade);
    p.ellipse(3, 11, 1, 1, P.creamLight);
    p.rect(2, 12, 2, 1, P.white);
  }
}

function cow(p: Painter, state: string, phase: number) {
  const asleep = state === 'sleeping';
  const walking = state === 'walk';
  const shift = asleep ? 3 : 0;
  p.line(5, 10 + shift, 3, 17 + shift, P.woodDark);
  p.polygon([[2, 16 + shift], [4, 17 + shift], [4, 20 + shift], [1, 19 + shift]], P.inkSoft);
  const foot = (x: number, y: number, front: boolean) => {
    p.polygon([[x, 15 + shift], [x + 3, 15 + shift], [x + 2, y], [x + 3, y + 2], [x - 1, y + 2]], P.inkSoft);
    p.line(x + 1, 16 + shift, x + 1, y, front ? P.creamLight : P.creamShade);
    p.rect(x, y + 1, 3, 1, P.ink);
  };
  if (!asleep) {
    foot(9, walking && phase === 0 ? 19 : 20, false);
    foot(22, walking && phase === 1 ? 19 : 20, false);
  }
  p.polygon([[7, 7 + shift], [18, 6 + shift], [23, 8 + shift], [25, 13 + shift], [23, 17 + shift], [9, 18 + shift], [5, 15 + shift], [5, 10 + shift]], P.inkSoft);
  p.polygon([[8, 8 + shift], [18, 7 + shift], [22, 9 + shift], [24, 13 + shift], [22, 16 + shift], [10, 17 + shift], [6, 14 + shift], [6, 10 + shift]], P.cream);
  p.polygon([[8, 8 + shift], [15, 8 + shift], [18, 10 + shift], [16, 14 + shift], [9, 15 + shift], [6, 12 + shift]], P.white);
  p.polygon([[10, 8 + shift], [14, 8 + shift], [15, 10 + shift], [13, 13 + shift], [10, 12 + shift]], P.inkSoft);
  p.polygon([[19, 9 + shift], [22, 10 + shift], [23, 13 + shift], [20, 15 + shift], [18, 13 + shift]], P.woodDark);
  if (asleep) {
    p.line(8, 20, 12, 20, P.inkSoft, 2);
    p.line(19, 20, 23, 20, P.inkSoft, 2);
  } else {
    p.rect(17, 16, 4, 2, P.skin);
    p.rect(18, 18, 1, 1, P.skinShade);
    foot(walking && phase ? 7 : 8, 20, true);
    foot(walking && phase ? 21 : 20, walking && phase ? 19 : 20, true);
  }
  const hy = asleep ? 4 : 0;
  p.polygon([[22, 8 + hy], [20, 5 + hy], [22, 5 + hy], [24, 8 + hy]], P.creamLight);
  p.polygon([[26, 8 + hy], [27, 5 + hy], [28, 5 + hy], [28, 9 + hy]], P.creamLight);
  p.polygon([[21, 9 + hy], [19, 8 + hy], [19, 10 + hy], [22, 12 + hy]], P.woodDark);
  p.polygon([[27, 9 + hy], [30, 8 + hy], [30, 11 + hy], [27, 12 + hy]], P.woodDark);
  p.polygon([[23, 7 + hy], [26, 7 + hy], [28, 10 + hy], [28, 15 + hy], [25, 18 + hy], [22, 16 + hy], [21, 11 + hy]], P.inkSoft);
  p.polygon([[23, 8 + hy], [26, 8 + hy], [27, 11 + hy], [27, 15 + hy], [23, 16 + hy], [22, 11 + hy]], P.creamLight);
  p.rect(23, 9 + hy, 2, 3, P.woodDark);
  p.ellipse(25, 15 + hy, 3, 2, P.skinShade);
  p.rect(23, 14 + hy, 4, 2, P.skin);
  p.rect(24, 15 + hy, 1, 1, P.woodDark);
  p.rect(26, 15 + hy, 1, 1, P.woodDark);
  p.rect(26, 11 + hy, asleep || state === 'happy' ? 2 : 1, 1, P.ink);
  if (state === 'happy') heart(p, 10, 1);
  if (asleep) { p.rect(14, 3, 4, 1, P.blueLight); p.line(17, 4, 14, 6, P.blueLight); p.rect(14, 7, 4, 1, P.blueLight); }
  if (state === 'product-ready') {
    p.rect(3, 16, 3, 1, P.blueDark);
    p.polygon([[3, 17], [6, 17], [7, 19], [7, 22], [2, 22], [2, 19]], P.inkSoft);
    p.rect(3, 18, 3, 3, P.creamLight);
    p.rect(3, 19, 3, 1, P.blue);
  }
}

/** Chicken 16x16, cow 32x24. 'walk' uses frame 0/1; walk0/walk1 aliases
 * also work for registries whose state key already contains the frame. */
export function createAnimalArt(species: string, state: string, frame = 0): PixelArt {
  const id = species.toLowerCase();
  const p = new Painter(id === 'cow' ? 32 : 16, id === 'cow' ? 24 : 16);
  const walkKey = /^walk-?([01])$/.exec(state);
  const mode = walkKey || state === 'walking' ? 'walk' : state;
  const phase = walkKey ? Number(walkKey[1]) : cycle(frame, 2);
  if (id === 'chicken') chicken(p, mode, phase);
  if (id === 'cow') cow(p, mode, phase);
  return p.finish();
}
