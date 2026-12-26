import { ROOF_PALETTES, SEASON_PALETTES, type SeasonPalette } from './palette';
import type { AdventurerClass, KingdomSeason } from './portfolioData';

export type Direction = 'down' | 'up' | 'left' | 'right';
export type RoofTone = 'teal' | 'plum' | 'crimson' | 'emerald';

export interface SpritePack {
  roundTree: HTMLCanvasElement;
  blossomTree: HTMLCanvasElement;
  pineTree: HTMLCanvasElement;
  castleTower: HTMLCanvasElement;
  castleGateTop: HTMLCanvasElement;
  castleGateLeft: HTMLCanvasElement;
  castleGateRight: HTMLCanvasElement;
  streetLamp: HTMLCanvasElement;
  fountainFrames: HTMLCanvasElement[];
  signpost: HTMLCanvasElement;
  rock: HTMLCanvasElement;
  bench: HTMLCanvasElement;
  barrel: HTMLCanvasElement;
  ateliers: Record<RoofTone, HTMLCanvasElement>;
  monument: HTMLCanvasElement;
}

class PixelCanvas {
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;

  constructor(readonly w: number, readonly h: number) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = w;
    this.canvas.height = h;
    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('2D context unavailable');
    ctx.imageSmoothingEnabled = false;
    this.ctx = ctx;
  }

  px(x: number, y: number, color: string) {
    this.ctx.fillStyle = color;
    this.ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
  }

  rect(x: number, y: number, w: number, h: number, color: string, alpha = 1) {
    if (w <= 0 || h <= 0) return;
    const prev = this.ctx.globalAlpha;
    if (alpha !== 1) this.ctx.globalAlpha = alpha;
    this.ctx.fillStyle = color;
    this.ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    if (alpha !== 1) this.ctx.globalAlpha = prev;
  }

  ellipse(cx: number, cy: number, rx: number, ry: number, color: string, alpha = 1) {
    const prev = this.ctx.globalAlpha;
    if (alpha !== 1) this.ctx.globalAlpha = alpha;
    this.ctx.fillStyle = color;
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      const dy = (y - cy) / ry;
      if (dy * dy > 1) continue;
      const half = Math.floor(rx * Math.sqrt(1 - dy * dy));
      this.ctx.fillRect(Math.round(cx - half), y, half * 2 + 1, 1);
    }
    if (alpha !== 1) this.ctx.globalAlpha = prev;
  }

  /**
   * Adds a crisp 1px dark silhouette outline around all opaque pixels.
   * This is the single biggest contributor to authentic 16-bit SNES/GBA clarity.
   */
  applyOutline(outlineColor: string, minY = 0) {
    const img = this.ctx.getImageData(0, 0, this.w, this.h);
    const data = img.data;
    const out: Array<[number, number]> = [];
    const opaque = (x: number, y: number) => {
      if (x < 0 || y < 0 || x >= this.w || y >= this.h) return false;
      return data[(y * this.w + x) * 4 + 3] > 200;
    };
    for (let y = minY; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        if (opaque(x, y)) continue;
        if (opaque(x - 1, y) || opaque(x + 1, y) || opaque(x, y - 1) || opaque(x, y + 1)) {
          out.push([x, y]);
        }
      }
    }
    this.ctx.fillStyle = outlineColor;
    for (const [x, y] of out) {
      this.ctx.fillRect(x, y, 1, 1);
    }
  }
}

function createRoundTree(p: SeasonPalette, blossom: boolean): HTMLCanvasElement {
  const g = new PixelCanvas(32, 38);
  const dark = blossom ? p.blossomDark : p.treeLeafDark;
  const mid = blossom ? p.blossomMid : p.treeLeafMid;
  const light = blossom ? p.blossomLight : p.treeLeafLight;
  const hi = blossom ? p.blossomHi : p.treeLeafHi;

  // Trunk
  g.rect(13, 22, 6, 13, p.trunkMid);
  g.rect(13, 22, 2, 13, p.trunkLight);
  g.rect(17, 22, 2, 13, p.trunkDark);
  g.rect(12, 33, 8, 2, p.trunkDark);
  g.rect(13, 33, 3, 2, p.trunkMid);

  // Canopy base silhouette (three clustered organic lobes)
  g.ellipse(16, 15, 11, 9, dark);
  g.ellipse(10, 17, 7, 6, dark);
  g.ellipse(22, 17, 7, 6, dark);
  g.ellipse(16, 9, 8, 6, dark);

  // Mid foliage clusters
  g.ellipse(15, 13, 10, 8, mid);
  g.ellipse(10, 15, 6, 5, mid);
  g.ellipse(21, 15, 6, 4.5, mid);
  g.ellipse(15, 8, 7, 5, mid);

  // Upper-left sunlit clusters
  g.ellipse(13, 11, 7, 5, light);
  g.ellipse(9, 13, 4, 3.5, light);
  g.ellipse(15, 6.5, 5, 3, light);
  g.ellipse(20, 12, 3.5, 2.5, light);

  // Crisp pixel highlights & scalloped foliage leaf clusters
  const hiDots = [
    [11, 5, 4, 1],
    [9, 6, 3, 2],
    [14, 7, 3, 1],
    [7, 10, 3, 2],
    [12, 10, 3, 1],
    [18, 9, 2, 1],
    [10, 14, 2, 1],
  ];
  for (const [x, y, w, h] of hiDots) {
    g.rect(x, y, w, h, hi);
  }
  // Organic inner pixel leaf scallops for authentic 16-bit canopy depth
  const leafShadows = [
    [11, 13, 3, 1],
    [16, 11, 3, 1],
    [8, 17, 4, 1],
    [14, 17, 5, 1],
    [20, 16, 4, 1],
    [11, 20, 4, 1],
    [17, 19, 4, 1],
  ];
  for (const [x, y, w, h] of leafShadows) {
    g.rect(x, y, w, h, dark);
    g.rect(x, y - 1, w, 1, mid);
  }

  // Deep underside clusters for volumetric feel
  g.rect(8, 21, 5, 2, dark);
  g.rect(17, 21, 7, 2, dark);
  g.rect(14, 22, 4, 1, p.trunkDark);

  g.applyOutline(p.outline);

  // Soft ground shadow painted BEHIND trunk bottom on final canvas
  const final = new PixelCanvas(32, 38);
  final.ellipse(16, 34, 10, 3, '#101828', 0.28);
  final.ctx.drawImage(g.canvas, 0, 0);
  return final.canvas;
}

function createPineTree(p: SeasonPalette, season: KingdomSeason): HTMLCanvasElement {
  const g = new PixelCanvas(24, 40);

  // Trunk
  g.rect(10, 29, 4, 7, p.trunkMid);
  g.rect(10, 29, 1, 7, p.trunkLight);
  g.rect(13, 29, 1, 7, p.trunkDark);

  // 3 stepped triangular tiers (bottom, mid, top)
  const tiers = [
    { topY: 18, height: 13, maxHalf: 9 },
    { topY: 11, height: 11, maxHalf: 7 },
    { topY: 3, height: 10, maxHalf: 5 },
  ];

  for (const tier of tiers) {
    for (let dy = 0; dy < tier.height; dy++) {
      const progress = dy / (tier.height - 1);
      const half = Math.max(1, Math.round(progress * tier.maxHalf));
      const y = tier.topY + dy;
      const x = 12 - half;
      const w = half * 2;
      g.rect(x, y, w, 1, p.pineDark);
      if (w >= 3) {
        g.rect(x + 1, y, Math.max(1, w - 2), 1, p.pineMid);
      }
      if (dy < tier.height - 2) {
        const litW = Math.max(1, Math.floor(w * 0.52));
        g.rect(x + 1, y, litW, 1, p.pineLight);
        if (season === 'winter' && dy <= tier.height - 4) {
          g.rect(x + 1, y, Math.max(1, Math.floor(w * 0.65)), 1, p.pineHi);
        } else if (dy <= 3) {
          g.rect(x + 1, y, Math.max(1, Math.floor(litW * 0.6)), 1, p.pineHi);
        }
      }
    }
    // Scalloped bottom needles
    const baseY = tier.topY + tier.height - 1;
    for (let sx = 12 - tier.maxHalf + 1; sx < 12 + tier.maxHalf - 1; sx += 3) {
      g.rect(sx, baseY + 1, 2, 1, p.pineDark);
    }
  }

  g.applyOutline(p.outline);

  const final = new PixelCanvas(24, 40);
  final.ellipse(12, 36, 8, 2.5, '#101828', 0.28);
  final.ctx.drawImage(g.canvas, 0, 0);
  return final.canvas;
}

function createAtelierBuilding(
  p: SeasonPalette,
  tone: RoofTone,
  night: boolean,
): HTMLCanvasElement {
  const r = ROOF_PALETTES[tone];
  const g = new PixelCanvas(64, 64);

  // Chimney on top-right
  g.rect(47, 5, 8, 13, p.stoneMid);
  g.rect(47, 5, 3, 12, p.stoneLight);
  g.rect(53, 5, 2, 12, p.stoneDark);
  g.rect(46, 4, 10, 3, p.stoneLight);
  g.rect(48, 5, 6, 1, p.outline);
  if (p.roofCapSnow) {
    g.rect(46, 3, 10, 2, p.roofCapSnow);
  }

  // Main sloped shingled roof (y=11..32, x=4..59)
  for (let row = 0; row < 21; row++) {
    const y = 11 + row;
    const inset = Math.max(0, Math.floor((20 - row) * 0.42));
    const left = 5 + inset;
    const right = 59 - inset;
    const w = right - left;
    g.rect(left, y, w, 1, r.mid);
    // Left sunlit roof slope bevel
    g.rect(left, y, Math.min(8, Math.floor(w * 0.25)), 1, r.light);
    // Right shaded slope bevel
    g.rect(right - Math.min(7, Math.floor(w * 0.2)), y, Math.min(7, Math.floor(w * 0.2)), 1, r.dark);
  }

  // Shingle rows (staggered crisp pixel tiles)
  for (let sy = 14; sy <= 29; sy += 4) {
    const rowIdx = Math.floor((sy - 14) / 4);
    const inset = Math.max(0, Math.floor((31 - sy) * 0.42));
    const left = 6 + inset;
    const right = 58 - inset;
    g.rect(left, sy + 2, right - left, 1, r.dark);
    for (let sx = left + (rowIdx % 2) * 3; sx < right - 2; sx += 6) {
      g.rect(sx, sy, 4, 2, sx < 24 ? r.light : r.mid);
      g.px(sx, sy, r.hi);
      g.rect(sx + 4, sy, 1, 3, r.dark);
    }
  }

  // Roof ridge cap
  g.rect(13, 10, 38, 2, r.hi);
  g.rect(13, 12, 38, 1, r.dark);
  if (p.roofCapSnow) {
    g.rect(12, 10, 40, 4, p.roofCapSnow);
    g.rect(9, 14, 46, 2, p.roofCapSnow);
    g.rect(15, 16, 12, 2, p.roofCapSnow);
    g.rect(35, 16, 15, 2, p.roofCapSnow);
  }

  // Roof eave trim & overhang shadow
  g.rect(4, 31, 56, 2, p.woodDark);
  g.rect(5, 31, 54, 1, p.woodLight);

  // Cream plaster facade (x=8..55, y=33..59)
  g.rect(8, 33, 48, 26, p.wallCream);
  g.rect(8, 33, 48, 2, p.wallCreamShade); // shadow under eaves
  g.rect(51, 33, 5, 26, p.wallCreamShade); // right wall shadow
  g.rect(9, 35, 3, 21, p.wallCreamHi); // left sunlit corner

  // Half-timber vertical & horizontal beams
  g.rect(8, 33, 2, 26, p.woodMid);
  g.rect(54, 33, 2, 26, p.woodDark);
  g.rect(29, 33, 2, 26, p.woodMid);

  // Stone foundation
  g.rect(7, 55, 50, 5, p.stoneMid);
  g.rect(7, 55, 50, 1, p.stoneHi);
  g.rect(7, 59, 50, 1, p.stoneDark);
  for (let bx = 9; bx < 54; bx += 7) {
    g.rect(bx, 56, 5, 3, bx % 2 === 0 ? p.stoneLight : p.stoneMid);
    g.rect(bx + 5, 56, 1, 3, p.stoneDark);
  }

  // Striped cloth shop awning over left window & door
  for (let ax = 10; ax < 54; ax += 4) {
    const isA = ((ax - 10) / 4) % 2 === 0;
    g.rect(ax, 34, 4, 5, isA ? r.awningA : r.awningB);
    g.rect(ax, 38, 4, 1, isA ? r.dark : p.wallCreamShade);
    // Scalloped hem
    g.rect(ax + 1, 39, 2, 1, isA ? r.awningA : r.awningB);
  }
  g.rect(10, 40, 44, 1, p.wallCreamShade);

  // Left shop window (x=13..25, y=42..51)
  const winGlass = night ? '#ffd95e' : '#5bb5e8';
  const winHi = night ? '#fff7bd' : '#a8e4ff';
  const winShade = night ? '#e89b2d' : '#2f72a8';

  g.rect(13, 42, 13, 10, p.woodDark);
  g.rect(14, 43, 11, 8, winGlass);
  g.rect(14, 43, 11, 2, winShade);
  g.rect(15, 45, 3, 2, winHi);
  g.rect(20, 45, 3, 2, winHi);
  // Window mullions
  g.rect(19, 43, 1, 8, p.woodMid);
  g.rect(14, 47, 11, 1, p.woodMid);
  // Flower box under window
  g.rect(12, 51, 15, 3, p.woodMid);
  g.rect(13, 51, 13, 1, p.woodHi);
  g.rect(14, 50, 11, 2, p.treeLeafMid);
  g.px(15, 50, p.flowerA);
  g.px(19, 49, p.flowerB);
  g.px(23, 50, p.flowerA);

  // Doorway on right-center (x=34..45, y=42..59)
  g.rect(33, 41, 14, 19, p.woodDark);
  g.rect(35, 43, 10, 16, p.woodMid);
  g.rect(36, 44, 3, 14, p.woodLight);
  g.rect(40, 44, 4, 14, p.woodMid);
  // Small glowing door glass pane
  g.rect(37, 45, 6, 4, night ? '#ffe478' : '#73c6f0');
  g.rect(38, 46, 2, 2, night ? '#fffbe0' : '#c7f0ff');
  // Brass doorknob
  g.rect(43, 52, 2, 2, '#f7ce46');
  // Threshold stone step
  g.rect(33, 59, 14, 2, p.stoneLight);
  g.rect(34, 60, 12, 1, p.stoneDark);

  // Hanging atelier signboard on left side (x=1..7, y=40..48)
  g.rect(2, 39, 6, 1, p.outline);
  g.rect(1, 41, 7, 8, p.woodDark);
  g.rect(2, 42, 5, 6, r.sign);
  g.rect(2, 42, 5, 1, r.hi);
  g.rect(3, 44, 3, 1, '#1c2030');
  g.rect(3, 46, 2, 1, '#1c2030');

  // Wooden barrel next to door (x=48..54, y=50..59)
  g.rect(48, 51, 7, 8, p.woodMid);
  g.rect(49, 51, 2, 8, p.woodLight);
  g.rect(53, 51, 2, 8, p.woodDark);
  g.rect(48, 53, 7, 1, p.stoneDark);
  g.rect(48, 56, 7, 1, p.stoneDark);

  g.applyOutline(p.outline);

  const final = new PixelCanvas(64, 64);
  // Ground cast shadow
  final.rect(6, 58, 54, 5, '#101828', 0.25);
  final.ctx.drawImage(g.canvas, 0, 0);
  return final.canvas;
}

function createCastleTower(p: SeasonPalette): HTMLCanvasElement {
  const g = new PixelCanvas(32, 56);

  // Spire flag
  g.rect(16, 1, 1, 6, p.outline);
  g.rect(17, 1, 6, 3, '#e84855');
  g.rect(17, 1, 4, 1, '#ff858d');

  // Conical slate-teal turret roof (y=6..21)
  for (let row = 0; row < 16; row++) {
    const half = Math.max(1, Math.round((row / 15) * 12));
    const y = 6 + row;
    g.rect(16 - half, y, half * 2, 1, '#316b85');
    g.rect(16 - half, y, Math.max(1, Math.floor(half * 0.85)), 1, '#4d92ad');
    g.rect(16 + Math.floor(half * 0.4), y, Math.max(1, Math.ceil(half * 0.6)), 1, '#20495e');
    if (p.roofCapSnow && row < 8) {
      g.rect(16 - half, y, Math.max(1, Math.floor(half * 1.4)), 1, p.roofCapSnow);
    }
  }

  // Battlement overhang (x=4..27, y=21..26)
  g.rect(4, 21, 24, 6, p.stoneMid);
  g.rect(4, 21, 24, 1, p.stoneHi);
  g.rect(4, 26, 24, 1, p.stoneDark);
  for (let mx = 4; mx < 28; mx += 6) {
    g.rect(mx, 19, 4, 3, p.stoneLight);
    g.rect(mx, 19, 4, 1, p.stoneHi);
  }

  // Tower masonry shaft (x=6..25, y=27..52)
  g.rect(6, 27, 20, 26, p.stoneMid);
  g.rect(6, 27, 6, 26, p.stoneLight);
  g.rect(21, 27, 5, 26, p.stoneDark);

  // Stone brick courses
  for (let by = 30; by < 51; by += 4) {
    g.rect(6, by, 20, 1, p.stoneDark);
    const shift = ((by / 4) % 2) * 3;
    for (let bx = 8 + shift; bx < 24; bx += 6) {
      g.rect(bx, by - 3, 1, 3, p.stoneDark);
    }
  }

  // Narrow medieval arrow-slit windows
  g.rect(14, 31, 4, 7, p.outline);
  g.rect(15, 32, 2, 5, '#3b4a69');
  g.rect(14, 42, 4, 6, p.outline);
  g.rect(15, 43, 2, 4, '#3b4a69');

  // Stone base plinth
  g.rect(5, 51, 22, 3, p.stoneDark);
  g.rect(6, 51, 18, 1, p.stoneLight);

  g.applyOutline(p.outline);

  const final = new PixelCanvas(32, 56);
  final.rect(4, 51, 26, 4, '#101828', 0.28);
  final.ctx.drawImage(g.canvas, 0, 0);
  return final.canvas;
}

function createCastleGatePieces(p: SeasonPalette, night: boolean) {
  // Top arch lintel (48x24) — drawn OVER player when walking through gate!
  const top = new PixelCanvas(48, 24);
  top.rect(2, 5, 44, 15, p.stoneMid);
  top.rect(2, 5, 44, 2, p.stoneHi);
  top.rect(2, 18, 44, 2, p.stoneDark);
  // Battlement crenels along top
  for (let mx = 2; mx < 46; mx += 7) {
    top.rect(mx, 1, 5, 5, p.stoneLight);
    top.rect(mx, 1, 5, 1, p.stoneHi);
  }
  // Crest shield plaque in center of gatehouse
  top.rect(20, 7, 8, 8, '#283655');
  top.rect(21, 8, 6, 6, '#f4c542');
  top.rect(22, 9, 4, 4, '#3a86ff');
  top.rect(23, 10, 2, 2, '#fff5cc');
  // Iron portcullis tips peeking below arch
  for (let px = 14; px <= 33; px += 4) {
    top.rect(px, 19, 2, 4, p.outline);
  }
  top.applyOutline(p.outline);

  // Left & Right gate pillars (16x32 each) with mounted torches!
  const makePillar = (side: 'left' | 'right') => {
    const pil = new PixelCanvas(16, 32);
    pil.rect(2, 2, 12, 28, p.stoneMid);
    pil.rect(2, 2, 4, 28, p.stoneLight);
    pil.rect(11, 2, 3, 28, p.stoneDark);
    for (let by = 6; by < 28; by += 5) {
      pil.rect(2, by, 12, 1, p.stoneDark);
    }
    // Hanging green banner on outer half
    const bx = side === 'left' ? 4 : 8;
    pil.rect(bx, 7, 4, 11, '#2a8f6a');
    pil.rect(bx + 1, 8, 2, 8, '#53c28b');
    pil.rect(bx + 1, 11, 2, 2, '#f7ce46');
    // Mounted wall torch
    const tx = side === 'left' ? 10 : 3;
    pil.rect(tx, 18, 3, 6, p.woodDark);
    pil.rect(tx, 16, 3, 3, night ? '#ff9f1c' : '#e07a2f');
    pil.rect(tx + 1, 15, 1, 2, '#fff3b0');
    pil.applyOutline(p.outline);
    return pil.canvas;
  };

  return {
    top: top.canvas,
    left: makePillar('left'),
    right: makePillar('right'),
  };
}

function createStreetLamp(p: SeasonPalette, night: boolean): HTMLCanvasElement {
  const g = new PixelCanvas(12, 28);
  // Base pedestal
  g.rect(4, 23, 4, 3, '#3c465c');
  g.rect(3, 25, 6, 2, '#2a3142');
  // Iron post
  g.rect(5, 10, 2, 14, '#353e52');
  g.rect(5, 10, 1, 14, '#5a6682');
  // Lantern head
  g.rect(3, 4, 6, 6, '#2a3142');
  g.rect(4, 5, 4, 4, night ? '#ffe36e' : '#b8e0f5');
  g.rect(5, 6, 2, 2, night ? '#ffffff' : '#e6f7ff');
  // Cap
  g.rect(2, 3, 8, 1, '#3c465c');
  g.rect(4, 2, 4, 1, '#5a6682');
  g.applyOutline(p.outline);

  const final = new PixelCanvas(12, 28);
  final.ellipse(6, 26, 4, 1.5, '#101828', 0.3);
  final.ctx.drawImage(g.canvas, 0, 0);
  return final.canvas;
}

function createFountainFrame(p: SeasonPalette, frame: number): HTMLCanvasElement {
  const g = new PixelCanvas(32, 30);
  // Circular stone basin
  g.ellipse(16, 20, 13, 8, p.stoneDark);
  g.ellipse(16, 19, 13, 7, p.stoneMid);
  g.ellipse(16, 18, 12, 6, p.stoneLight);
  // Water pool inside basin
  g.ellipse(16, 18, 10, 4.5, p.waterBase);
  g.ellipse(15, 17, 7, 2.5, p.waterLight);

  // Ripples based on frame
  const rx = frame === 0 ? 5 : frame === 1 ? 7 : 9;
  g.rect(16 - rx, 19, 2, 1, p.waterFoam);
  g.rect(16 + rx - 2, 18, 2, 1, p.waterFoam);

  // Central carved pedestal
  g.rect(13, 9, 6, 10, p.stoneMid);
  g.rect(13, 9, 2, 10, p.stoneHi);
  g.rect(17, 9, 2, 10, p.stoneDark);
  g.rect(11, 8, 10, 3, p.stoneLight);
  g.rect(14, 5, 4, 4, p.stoneHi);

  // Animated water arcs spraying from top
  const sprayOffset = frame % 3;
  g.rect(15, 2 + (sprayOffset === 0 ? 0 : 1), 2, 3, p.waterFoam);
  g.rect(12, 4 + sprayOffset, 2, 3, p.waterLight);
  g.rect(18, 4 + ((sprayOffset + 1) % 3), 2, 3, p.waterLight);
  g.rect(10, 9 + sprayOffset, 2, 5, p.waterFoam);
  g.rect(20, 9 + ((sprayOffset + 2) % 3), 2, 5, p.waterFoam);

  g.applyOutline(p.outline);

  const final = new PixelCanvas(32, 30);
  final.ellipse(16, 23, 14, 6, '#101828', 0.25);
  final.ctx.drawImage(g.canvas, 0, 0);
  return final.canvas;
}

function createMonument(p: SeasonPalette): HTMLCanvasElement {
  const g = new PixelCanvas(32, 36);
  // Stepped stone pedestal
  g.rect(5, 27, 22, 6, p.stoneMid);
  g.rect(5, 27, 22, 1, p.stoneHi);
  g.rect(7, 23, 18, 5, p.stoneLight);
  g.rect(9, 11, 14, 13, p.stoneMid);
  g.rect(9, 11, 4, 13, p.stoneLight);
  g.rect(19, 11, 4, 13, p.stoneDark);
  // Pointed obelisk crown
  g.rect(11, 8, 10, 3, p.stoneLight);
  g.rect(13, 5, 6, 3, p.stoneHi);
  // Glowing golden emblem & code brackets on plaque
  g.rect(11, 13, 10, 8, '#28324d');
  g.rect(12, 14, 8, 6, '#f4c542');
  g.rect(13, 15, 6, 4, '#28324d');
  g.px(14, 16, '#7bf1ff');
  g.px(13, 17, '#7bf1ff');
  g.px(14, 18, '#7bf1ff');
  g.px(17, 16, '#7bf1ff');
  g.px(18, 17, '#7bf1ff');
  g.px(17, 18, '#7bf1ff');
  g.applyOutline(p.outline);

  const final = new PixelCanvas(32, 36);
  final.ellipse(16, 32, 12, 3.5, '#101828', 0.28);
  final.ctx.drawImage(g.canvas, 0, 0);
  return final.canvas;
}

function createSignpost(p: SeasonPalette): HTMLCanvasElement {
  const g = new PixelCanvas(14, 18);
  g.rect(6, 9, 2, 7, p.woodDark);
  g.rect(6, 9, 1, 7, p.woodMid);
  g.rect(2, 3, 10, 7, p.woodLight);
  g.rect(2, 3, 10, 1, p.woodHi);
  g.rect(2, 9, 10, 1, p.woodDark);
  g.rect(4, 5, 6, 1, p.woodDark);
  g.rect(4, 7, 4, 1, p.woodDark);
  g.applyOutline(p.outline);
  const final = new PixelCanvas(14, 18);
  final.ellipse(7, 16, 4, 1.5, '#101828', 0.25);
  final.ctx.drawImage(g.canvas, 0, 0);
  return final.canvas;
}

function createRock(p: SeasonPalette): HTMLCanvasElement {
  const g = new PixelCanvas(16, 14);
  g.ellipse(8, 8, 6, 4, p.stoneDark);
  g.ellipse(7, 7, 5, 3, p.stoneMid);
  g.rect(4, 5, 4, 2, p.stoneLight);
  g.px(5, 5, p.stoneHi);
  g.applyOutline(p.outline);
  const final = new PixelCanvas(16, 14);
  final.ellipse(8, 11, 6, 2, '#101828', 0.22);
  final.ctx.drawImage(g.canvas, 0, 0);
  return final.canvas;
}

function createBench(p: SeasonPalette): HTMLCanvasElement {
  const g = new PixelCanvas(24, 14);
  g.rect(3, 3, 18, 3, p.woodLight);
  g.rect(3, 3, 18, 1, p.woodHi);
  g.rect(2, 7, 20, 3, p.woodMid);
  g.rect(3, 7, 18, 1, p.woodLight);
  g.rect(4, 10, 2, 3, p.woodDark);
  g.rect(18, 10, 2, 3, p.woodDark);
  g.applyOutline(p.outline);
  const final = new PixelCanvas(24, 14);
  final.rect(2, 11, 20, 2, '#101828', 0.24);
  final.ctx.drawImage(g.canvas, 0, 0);
  return final.canvas;
}

function createBarrel(p: SeasonPalette): HTMLCanvasElement {
  const g = new PixelCanvas(12, 14);
  g.rect(2, 2, 8, 10, p.woodMid);
  g.rect(3, 2, 2, 10, p.woodLight);
  g.rect(8, 2, 2, 10, p.woodDark);
  g.rect(2, 4, 8, 1, p.stoneDark);
  g.rect(2, 9, 8, 1, p.stoneDark);
  g.applyOutline(p.outline);
  const final = new PixelCanvas(12, 14);
  final.ellipse(6, 12, 4, 1.5, '#101828', 0.24);
  final.ctx.drawImage(g.canvas, 0, 0);
  return final.canvas;
}

const spritePackCache = new Map<string, SpritePack>();

export function getSpritePack(season: KingdomSeason, night: boolean): SpritePack {
  const key = `${season}:${night ? 'night' : 'day'}`;
  const cached = spritePackCache.get(key);
  if (cached) return cached;

  const p = SEASON_PALETTES[season];
  const gate = createCastleGatePieces(p, night);
  const pack: SpritePack = {
    roundTree: createRoundTree(p, false),
    blossomTree: createRoundTree(p, true),
    pineTree: createPineTree(p, season),
    castleTower: createCastleTower(p),
    castleGateTop: gate.top,
    castleGateLeft: gate.left,
    castleGateRight: gate.right,
    streetLamp: createStreetLamp(p, night),
    fountainFrames: [0, 1, 2].map((f) => createFountainFrame(p, f)),
    signpost: createSignpost(p),
    rock: createRock(p),
    bench: createBench(p),
    barrel: createBarrel(p),
    monument: createMonument(p),
    ateliers: {
      teal: createAtelierBuilding(p, 'teal', night),
      plum: createAtelierBuilding(p, 'plum', night),
      crimson: createAtelierBuilding(p, 'crimson', night),
      emerald: createAtelierBuilding(p, 'emerald', night),
    },
  };
  spritePackCache.set(key, pack);
  return pack;
}

// ============================================================================
// Playable Character Sprites (16x22 art px) — Knight / Mage / Engineer
// ============================================================================

const charSpriteCache = new Map<string, HTMLCanvasElement>();

function drawAdventurerFrame(
  cls: AdventurerClass,
  dir: Direction,
  step: 0 | 1 | 2,
): HTMLCanvasElement {
  const g = new PixelCanvas(18, 24);
  const outline = '#1b1d2e';
  const skin = '#ffd2a6';
  const skinShade = '#e0a575';
  const bob = step === 0 ? 0 : -1;
  const leftLegY = step === 1 ? 18 : 19;
  const rightLegY = step === 2 ? 18 : 19;

  // Boots / legs
  g.rect(6, leftLegY, 2, 3, '#3b2b26');
  g.rect(10, rightLegY, 2, 3, '#3b2b26');

  if (cls === 'knight') {
    // Red cape behind body
    if (dir !== 'up') {
      g.rect(5, 11 + bob, 8, 8, '#c92a3e');
      g.rect(4, 13 + bob, 10, 5, '#a61e30');
    }
    // Armor torso
    g.rect(6, 11 + bob, 6, 7, '#3b5b9e');
    g.rect(7, 12 + bob, 4, 4, '#cbd5e1');
    g.rect(8, 12 + bob, 2, 2, '#f8fafc');
    g.rect(6, 16 + bob, 6, 1, '#f4c542'); // gold belt
    if (dir === 'up') {
      g.rect(5, 11 + bob, 8, 8, '#d93644');
      g.rect(6, 11 + bob, 3, 7, '#f0545e');
    }
    // Head & spiky dark hair
    g.rect(6, 5 + bob, 6, 6, skin);
    g.rect(6, 10 + bob, 6, 1, skinShade);
    g.rect(5, 3 + bob, 8, 4, '#24293d');
    g.rect(6, 2 + bob, 6, 2, '#3b4261');
    g.px(5, 2 + bob, '#24293d');
    g.px(12, 2 + bob, '#24293d');
    if (dir === 'up') {
      g.rect(5, 4 + bob, 8, 7, '#24293d');
      g.rect(6, 3 + bob, 5, 3, '#3b4261');
    } else if (dir === 'down') {
      g.rect(7, 7 + bob, 1, 2, '#1b1d2e');
      g.rect(10, 7 + bob, 1, 2, '#1b1d2e');
      g.px(6, 9 + bob, '#f29494');
      g.px(11, 9 + bob, '#f29494');
    } else if (dir === 'left') {
      g.rect(6, 6 + bob, 4, 5, skin);
      g.rect(7, 7 + bob, 1, 2, '#1b1d2e');
      g.px(6, 9 + bob, '#f29494');
      g.rect(9, 4 + bob, 4, 6, '#24293d');
      g.rect(9, 4 + bob, 2, 2, '#3b4261');
    } else {
      g.rect(8, 6 + bob, 4, 5, skin);
      g.rect(10, 7 + bob, 1, 2, '#1b1d2e');
      g.px(11, 9 + bob, '#f29494');
      g.rect(5, 4 + bob, 4, 6, '#24293d');
      g.rect(6, 4 + bob, 2, 2, '#3b4261');
    }
    // Sword & Kite Shield
    if (dir === 'down' || dir === 'right') {
      g.rect(13, 5 + bob, 2, 10, '#e2e8f0');
      g.px(13, 4 + bob, '#ffffff');
      g.rect(12, 14 + bob, 4, 1, '#f4c542');
      g.rect(13, 15 + bob, 2, 2, '#7a4d30');
    }
    if (dir === 'down' || dir === 'left') {
      g.rect(3, 12 + bob, 4, 5, '#2563eb');
      g.rect(4, 13 + bob, 2, 3, '#f4c542');
    }
  } else if (cls === 'mage') {
    // Purple wizard robe
    g.rect(5, 11 + bob, 8, 8, '#5b3cc4');
    g.rect(6, 11 + bob, 3, 8, '#7c5ce6');
    g.rect(5, 17 + bob, 8, 2, '#f4c542');
    // Head
    g.rect(6, 6 + bob, 6, 5, skin);
    g.rect(5, 6 + bob, 2, 5, '#d97736'); // warm orange hair
    g.rect(11, 6 + bob, 2, 5, '#d97736');
    if (dir === 'up') {
      g.rect(5, 7 + bob, 8, 5, '#c46224');
    } else if (dir === 'down') {
      g.rect(7, 8 + bob, 1, 2, '#1b1d2e');
      g.rect(10, 8 + bob, 1, 2, '#1b1d2e');
      g.px(6, 10 + bob, '#f29494');
      g.px(11, 10 + bob, '#f29494');
    } else if (dir === 'left') {
      g.rect(6, 8 + bob, 1, 2, '#1b1d2e');
    } else {
      g.rect(11, 8 + bob, 1, 2, '#1b1d2e');
    }
    // Iconic pointy wizard hat!
    g.rect(3, 5 + bob, 12, 2, '#5b3cc4');
    g.rect(5, 4 + bob, 8, 2, '#f4c542'); // gold hatband
    g.rect(6, 2 + bob, 6, 2, '#6d4ce0');
    g.rect(8, 1 + bob, 4, 2, '#8b6df2');
    // Crystal magic staff
    const staffX = dir === 'left' ? 3 : 14;
    g.rect(staffX, 7 + bob, 1, 13, '#8a5735');
    g.rect(staffX - 1, 5 + bob, 3, 3, '#38bdf8');
    g.px(staffX, 6 + bob, '#e0f7ff');
  } else {
    // Engineer (full-stack craftsman with brass goggles & blueprint)
    g.rect(5, 11 + bob, 8, 8, '#334155'); // work apron
    g.rect(6, 11 + bob, 6, 3, '#f8fafc'); // cream shirt collar
    g.rect(7, 13 + bob, 4, 5, '#475569');
    g.rect(5, 16 + bob, 8, 1, '#d97706'); // toolbelt
    g.rect(6, 5 + bob, 6, 6, skin);
    g.rect(5, 3 + bob, 8, 3, '#6b3e26');
    // Brass goggles on forehead!
    g.rect(5, 4 + bob, 8, 2, '#d97706');
    g.rect(6, 4 + bob, 2, 2, '#7dd3fc');
    g.rect(10, 4 + bob, 2, 2, '#7dd3fc');
    if (dir === 'up') {
      g.rect(5, 4 + bob, 8, 7, '#6b3e26');
      g.rect(5, 5 + bob, 8, 1, '#d97706');
    } else if (dir === 'down') {
      g.rect(7, 7 + bob, 1, 2, '#1b1d2e');
      g.rect(10, 7 + bob, 1, 2, '#1b1d2e');
    } else if (dir === 'left') {
      g.rect(6, 7 + bob, 1, 2, '#1b1d2e');
    } else {
      g.rect(11, 7 + bob, 1, 2, '#1b1d2e');
    }
    // Blueprint scroll / wrench
    const toolX = dir === 'left' ? 3 : 13;
    g.rect(toolX, 11 + bob, 2, 6, '#38bdf8');
    g.rect(toolX, 11 + bob, 2, 1, '#e0f2fe');
  }

  g.applyOutline(outline);

  const final = new PixelCanvas(18, 24);
  final.ellipse(9, 21, 5, 2, '#101828', 0.34);
  final.ctx.drawImage(g.canvas, 0, 0);
  return final.canvas;
}

export function getCharacterSprite(
  cls: AdventurerClass,
  dir: Direction,
  step: 0 | 1 | 2,
): HTMLCanvasElement {
  const key = `${cls}:${dir}:${step}`;
  const cached = charSpriteCache.get(key);
  if (cached) return cached;
  const sprite = drawAdventurerFrame(cls, dir, step);
  charSpriteCache.set(key, sprite);
  return sprite;
}

const npcSpriteCache = new Map<number, HTMLCanvasElement>();

export function getNpcSprite(bobFrame: 0 | 1): HTMLCanvasElement {
  const cached = npcSpriteCache.get(bobFrame);
  if (cached) return cached;
  const g = new PixelCanvas(18, 24);
  const b = bobFrame;
  // Friendly Castle Archivist NPC in teal/gold robe
  g.rect(6, 19, 2, 3, '#3b2b26');
  g.rect(10, 19, 2, 3, '#3b2b26');
  g.rect(5, 11 + b, 8, 8, '#1e6e6e');
  g.rect(7, 11 + b, 4, 8, '#2b9e8f');
  g.rect(8, 12 + b, 2, 6, '#f4c542');
  g.rect(6, 5 + b, 6, 6, '#ffd2a6');
  g.rect(5, 3 + b, 8, 4, '#e2e8f0'); // wise silver hair
  g.rect(6, 2 + b, 6, 2, '#ffffff');
  g.rect(7, 7 + b, 1, 2, '#1b1d2e');
  g.rect(10, 7 + b, 1, 2, '#1b1d2e');
  g.rect(7, 10 + b, 4, 2, '#e2e8f0'); // neat beard
  g.applyOutline('#1b1d2e');

  const final = new PixelCanvas(18, 24);
  final.ellipse(9, 21, 5, 2, '#101828', 0.3);
  final.ctx.drawImage(g.canvas, 0, 0);
  npcSpriteCache.set(bobFrame, final.canvas);
  return final.canvas;
}

const portraitCache = new Map<AdventurerClass, string>();

/**
 * Generates a crisp upscaled pixel-art portrait data URL for the RPG HUD card,
 * matching Castle Kingdom's live Canvas-generated portrait style.
 */
export function getCharacterPortraitUrl(cls: AdventurerClass): string {
  const cached = portraitCache.get(cls);
  if (cached) return cached;

  const sprite = getCharacterSprite(cls, 'down', 0);
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (!ctx) return '';
  ctx.imageSmoothingEnabled = false;

  // Atmospheric twilight-castle backdrop inside portrait frame
  const grad = ctx.createLinearGradient(0, 0, 0, 64);
  grad.addColorStop(0, '#2a2452');
  grad.addColorStop(1, '#483b7a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);

  // Subtle pixel castle battlement silhouette in background
  ctx.fillStyle = '#362d63';
  ctx.fillRect(0, 42, 64, 22);
  ctx.fillRect(4, 34, 12, 8);
  ctx.fillRect(48, 34, 12, 8);

  // Draw head/torso zoomed 4x crisp
  ctx.drawImage(sprite, 1, 0, 16, 16, 0, 4, 64, 64);
  const url = c.toDataURL('image/png');
  portraitCache.set(cls, url);
  return url;
}
