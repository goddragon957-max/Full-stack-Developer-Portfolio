import { SEASON_PALETTES, type SeasonPalette } from './palette';
import {
  KINGDOM_ATELIERS,
  type AdventurerClass,
  type AtelierProject,
  type KingdomSeason,
  type KingdomTimeMode,
} from './portfolioData';
import {
  getCharacterSprite,
  getNpcSprite,
  getSpritePack,
  type Direction,
} from './sprites';
import {
  MAP_H,
  MAP_W,
  TILE_SIZE,
  type GroundTile,
  type KingdomWorld,
} from './worldMap';

export interface PlayerState {
  tileX: number;
  tileY: number;
  facing: Direction;
  moving: boolean;
  walkPhase: number;
}

export interface WarpEffect {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  startedAt: number;
  durationMs: number;
}

export interface AmbientParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  phase: number;
  alt: boolean;
}

function tileHash(x: number, y: number, salt = 0): number {
  let n = (x * 374761393 + y * 668265263 + salt * 1442695041) | 0;
  n = (n ^ (n >>> 13)) * 1274126177;
  return (n ^ (n >>> 16)) >>> 0;
}

const groundCache = new Map<KingdomSeason, HTMLCanvasElement>();

function tileAt(tiles: GroundTile[][], x: number, y: number): GroundTile {
  if (y < 0 || y >= MAP_H || x < 0 || x >= MAP_W) return 'grass';
  return tiles[y][x];
}

function buildStaticGroundCanvas(
  world: KingdomWorld,
  season: KingdomSeason,
): HTMLCanvasElement {
  const cached = groundCache.get(season);
  if (cached) return cached;

  const p: SeasonPalette = SEASON_PALETTES[season];
  const c = document.createElement('canvas');
  c.width = MAP_W * TILE_SIZE;
  c.height = MAP_H * TILE_SIZE;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('2D context unavailable');
  ctx.imageSmoothingEnabled = false;

  const tiles = world.tiles;

  for (let ty = 0; ty < MAP_H; ty++) {
    for (let tx = 0; tx < MAP_W; tx++) {
      const t = tiles[ty][tx];
      const ox = tx * TILE_SIZE;
      const oy = ty * TILE_SIZE;
      const h = tileHash(tx, ty);

      if (t === 'grass' || t === 'wall') {
        // Unified luminous meadow base (zero checkerboard grid!) with organic pixel tufts
        ctx.fillStyle = p.grassBase;
        ctx.fillRect(ox, oy, TILE_SIZE, TILE_SIZE);
        // Subtle organic grass variation clusters
        if (h % 4 === 0) {
          ctx.fillStyle = p.grassMid;
          ctx.fillRect(ox + 1 + (h % 8), oy + 2 + ((h >>> 4) % 8), 5, 3);
        }
        if (h % 3 === 0) {
          ctx.fillStyle = p.grassLight;
          const gx = ox + 2 + (h % 10);
          const gy = oy + 3 + ((h >>> 4) % 9);
          ctx.fillRect(gx, gy, 1, 2);
          ctx.fillRect(gx + 2, gy + 1, 1, 2);
        }
        if (h % 5 === 1) {
          ctx.fillStyle = p.grassShade;
          const sx = ox + 3 + ((h >>> 6) % 9);
          const sy = oy + 5 + ((h >>> 10) % 7);
          ctx.fillRect(sx, sy + 1, 3, 1);
          ctx.fillRect(sx + 1, sy, 1, 2);
        }
        // Sparse crisp pixel wildflowers
        if (t === 'grass' && h % 11 === 0) {
          const fx = ox + 3 + ((h >>> 3) % 10);
          const fy = oy + 3 + ((h >>> 8) % 10);
          const fc = h % 33 === 0 ? p.flowerA : h % 22 === 0 ? p.flowerB : p.flowerC;
          ctx.fillStyle = p.grassShade;
          ctx.fillRect(fx, fy + 2, 1, 1);
          ctx.fillStyle = fc;
          ctx.fillRect(fx - 1, fy, 3, 1);
          ctx.fillRect(fx, fy - 1, 1, 3);
          ctx.fillStyle = p.flowerB;
          ctx.fillRect(fx, fy, 1, 1);
        }
      } else if (t === 'road') {
        // Warm sandy-cream RPG dirt road
        ctx.fillStyle = p.roadBase;
        ctx.fillRect(ox, oy, TILE_SIZE, TILE_SIZE);
        if (h % 4 === 0) {
          ctx.fillStyle = p.roadLight;
          ctx.fillRect(ox + 2 + (h % 10), oy + 3 + ((h >>> 4) % 9), 3, 1);
        }
        if (h % 6 === 0) {
          ctx.fillStyle = p.roadShade;
          ctx.fillRect(ox + 4 + ((h >>> 5) % 8), oy + 5 + ((h >>> 9) % 8), 2, 1);
        }

        // 4-neighbor auto-tile grass-edge overhang so roads look organic & crisp!
        const nGrass = tileAt(tiles, tx, ty - 1) === 'grass';
        const sGrass = tileAt(tiles, tx, ty + 1) === 'grass';
        const wGrass = tileAt(tiles, tx - 1, ty) === 'grass';
        const eGrass = tileAt(tiles, tx + 1, ty) === 'grass';

        if (nGrass) {
          ctx.fillStyle = p.grassBase;
          ctx.fillRect(ox, oy, TILE_SIZE, 2);
          ctx.fillStyle = p.grassEdge;
          ctx.fillRect(ox, oy + 2, TILE_SIZE, 1);
          ctx.fillStyle = p.roadBorder;
          ctx.fillRect(ox, oy + 3, TILE_SIZE, 1);
          for (let sx = 1; sx < 15; sx += 4) {
            ctx.fillStyle = p.grassShade;
            ctx.fillRect(ox + sx, oy + 2, 2, 1);
          }
        }
        if (sGrass) {
          ctx.fillStyle = p.roadShade;
          ctx.fillRect(ox, oy + 12, TILE_SIZE, 1);
          ctx.fillStyle = p.grassEdge;
          ctx.fillRect(ox, oy + 13, TILE_SIZE, 1);
          ctx.fillStyle = p.grassBase;
          ctx.fillRect(ox, oy + 14, TILE_SIZE, 2);
        }
        if (wGrass) {
          ctx.fillStyle = p.grassBase;
          ctx.fillRect(ox, oy, 2, TILE_SIZE);
          ctx.fillStyle = p.grassEdge;
          ctx.fillRect(ox + 2, oy, 1, TILE_SIZE);
          ctx.fillStyle = p.roadShade;
          ctx.fillRect(ox + 3, oy, 1, TILE_SIZE);
        }
        if (eGrass) {
          ctx.fillStyle = p.roadShade;
          ctx.fillRect(ox + 12, oy, 1, TILE_SIZE);
          ctx.fillStyle = p.grassEdge;
          ctx.fillRect(ox + 13, oy, 1, TILE_SIZE);
          ctx.fillStyle = p.grassBase;
          ctx.fillRect(ox + 14, oy, 2, TILE_SIZE);
        }
      } else if (t === 'cobble') {
        // Clean medieval courtyard cobblestone pavers
        ctx.fillStyle = p.cobbleMortar;
        ctx.fillRect(ox, oy, TILE_SIZE, TILE_SIZE);
        const bricks = [
          [0, 0, 7, 7],
          [8, 0, 7, 7],
          [0, 8, 4, 7],
          [5, 8, 6, 7],
          [12, 8, 4, 7],
        ];
        for (let bi = 0; bi < bricks.length; bi++) {
          const [bx, by, bw, bh] = bricks[bi];
          const bhHash = tileHash(tx * 5 + bi, ty * 7 + bi);
          ctx.fillStyle =
            bhHash % 4 === 0 ? p.cobbleLight : bhHash % 5 === 0 ? p.cobbleShade : p.cobbleBase;
          ctx.fillRect(ox + bx, oy + by, bw, bh);
          ctx.fillStyle = p.cobbleLight;
          ctx.fillRect(ox + bx, oy + by, bw, 1);
          ctx.fillStyle = p.cobbleShade;
          ctx.fillRect(ox + bx, oy + by + bh - 1, bw, 1);
        }
        // Clean curb rim where cobble touches courtyard grass
        if (tileAt(tiles, tx, ty - 1) === 'grass') {
          ctx.fillStyle = p.outlineSoft;
          ctx.fillRect(ox, oy, TILE_SIZE, 1);
        }
        if (tileAt(tiles, tx, ty + 1) === 'grass') {
          ctx.fillStyle = p.outlineSoft;
          ctx.fillRect(ox, oy + 15, TILE_SIZE, 1);
        }
        if (tileAt(tiles, tx - 1, ty) === 'grass') {
          ctx.fillStyle = p.outlineSoft;
          ctx.fillRect(ox, oy, 1, TILE_SIZE);
        }
        if (tileAt(tiles, tx + 1, ty) === 'grass') {
          ctx.fillStyle = p.outlineSoft;
          ctx.fillRect(ox + 15, oy, 1, TILE_SIZE);
        }
      } else if (t === 'wheat') {
        // Crisp RPG golden wheat stalks (snow-frosted in winter!)
        ctx.fillStyle = p.wheatDark;
        ctx.fillRect(ox, oy, TILE_SIZE, TILE_SIZE);
        for (let wy = 0; wy < TILE_SIZE; wy += 4) {
          for (let wx = 0; wx < TILE_SIZE; wx += 4) {
            const shift = ((wy / 4) % 2) * 2;
            const px = ox + ((wx + shift) % TILE_SIZE);
            const py = oy + wy;
            ctx.fillStyle = p.wheatMid;
            ctx.fillRect(px, py + 1, 3, 2);
            ctx.fillStyle = p.wheatLight;
            ctx.fillRect(px, py, 2, 2);
            ctx.fillStyle = p.wheatHi;
            ctx.fillRect(px, py, 1, 1);
          }
        }
        // Subtle dark border on outer edges of wheat field
        if (tileAt(tiles, tx, ty - 1) !== 'wheat') {
          ctx.fillStyle = p.outlineSoft;
          ctx.fillRect(ox, oy, TILE_SIZE, 1);
        }
        if (tileAt(tiles, tx, ty + 1) !== 'wheat') {
          ctx.fillStyle = p.outlineSoft;
          ctx.fillRect(ox, oy + 15, TILE_SIZE, 1);
        }
        if (tileAt(tiles, tx - 1, ty) !== 'wheat') {
          ctx.fillStyle = p.outlineSoft;
          ctx.fillRect(ox, oy, 1, TILE_SIZE);
        }
        if (tileAt(tiles, tx + 1, ty) !== 'wheat') {
          ctx.fillStyle = p.outlineSoft;
          ctx.fillRect(ox + 15, oy, 1, TILE_SIZE);
        }
      } else if (t === 'water') {
        ctx.fillStyle = p.waterBase;
        ctx.fillRect(ox, oy, TILE_SIZE, TILE_SIZE);
        // Deeper center water column
        const wLand = tileAt(tiles, tx - 1, ty) !== 'water' && tileAt(tiles, tx - 1, ty) !== 'bridge';
        const eLand = tileAt(tiles, tx + 1, ty) !== 'water' && tileAt(tiles, tx + 1, ty) !== 'bridge';
        if (!wLand && !eLand) {
          ctx.fillStyle = p.waterDeep;
          ctx.fillRect(ox + 1, oy, TILE_SIZE - 2, TILE_SIZE);
        }
        // Crisp layered riverbank cliff & foam edges
        if (wLand) {
          ctx.fillStyle = p.grassEdge;
          ctx.fillRect(ox, oy, 2, TILE_SIZE);
          ctx.fillStyle = p.bankTop;
          ctx.fillRect(ox + 2, oy, 2, TILE_SIZE);
          ctx.fillStyle = p.bankDark;
          ctx.fillRect(ox + 4, oy, 1, TILE_SIZE);
          ctx.fillStyle = p.waterFoam;
          ctx.fillRect(ox + 5, oy + ((ty * 5) % 4), 1, 9);
        }
        if (eLand) {
          ctx.fillStyle = p.waterFoam;
          ctx.fillRect(ox + 10, oy + ((ty * 3) % 5), 1, 8);
          ctx.fillStyle = p.bankDark;
          ctx.fillRect(ox + 11, oy, 1, TILE_SIZE);
          ctx.fillStyle = p.bankTop;
          ctx.fillRect(ox + 12, oy, 2, TILE_SIZE);
          ctx.fillStyle = p.grassEdge;
          ctx.fillRect(ox + 14, oy, 2, TILE_SIZE);
        }
        // Floating lily pads on calm river spots
        if (!wLand && !eLand && h % 7 === 0 && season !== 'winter') {
          ctx.fillStyle = p.treeLeafDark;
          ctx.fillRect(ox + 5, oy + 6, 5, 4);
          ctx.fillStyle = p.treeLeafLight;
          ctx.fillRect(ox + 6, oy + 6, 3, 2);
          ctx.fillStyle = p.waterBase;
          ctx.fillRect(ox + 9, oy + 7, 1, 1);
        }
        // Cast shadow directly beneath wooden bridge
        if (tileAt(tiles, tx, ty - 1) === 'bridge') {
          ctx.fillStyle = 'rgba(15, 28, 56, 0.34)';
          ctx.fillRect(ox, oy, TILE_SIZE, 4);
        }
      } else if (t === 'bridge') {
        // River underneath edge + sturdy wooden plank bridge!
        ctx.fillStyle = p.waterDeep;
        ctx.fillRect(ox, oy, TILE_SIZE, TILE_SIZE);
        const isTop = tileAt(tiles, tx, ty - 1) !== 'bridge';
        const isBottom = tileAt(tiles, tx, ty + 1) !== 'bridge';

        // Vertical planks
        for (let px = 0; px < TILE_SIZE; px += 4) {
          ctx.fillStyle = p.woodDark;
          ctx.fillRect(ox + px, oy, 4, TILE_SIZE);
          ctx.fillStyle = (px / 4) % 2 === 0 ? p.woodMid : p.woodLight;
          ctx.fillRect(ox + px + 1, oy, 3, TILE_SIZE);
          // Nail dots
          ctx.fillStyle = p.outline;
          ctx.fillRect(ox + px + 2, oy + 3, 1, 1);
          ctx.fillRect(ox + px + 2, oy + 12, 1, 1);
        }
        // Wooden top handrail
        if (isTop) {
          ctx.fillStyle = p.outline;
          ctx.fillRect(ox, oy, TILE_SIZE, 1);
          ctx.fillStyle = p.woodHi;
          ctx.fillRect(ox, oy + 1, TILE_SIZE, 2);
          ctx.fillStyle = p.woodDark;
          ctx.fillRect(ox, oy + 3, TILE_SIZE, 1);
          // Bridge posts
          ctx.fillStyle = p.woodLight;
          ctx.fillRect(ox + 2, oy, 3, 4);
          ctx.fillRect(ox + 11, oy, 3, 4);
        }
        // Wooden bottom rail + water drop shadow
        if (isBottom) {
          ctx.fillStyle = p.woodHi;
          ctx.fillRect(ox, oy + 11, TILE_SIZE, 2);
          ctx.fillStyle = p.woodDark;
          ctx.fillRect(ox, oy + 13, TILE_SIZE, 2);
          ctx.fillStyle = p.outline;
          ctx.fillRect(ox, oy + 15, TILE_SIZE, 1);
        }
      }
    }
  }

  // Paint crenellated stone castle wall masonry along wall tiles
  for (let ty = 0; ty < MAP_H; ty++) {
    for (let tx = 0; tx < MAP_W; tx++) {
      if (tiles[ty][tx] !== 'wall') continue;
      const ox = tx * TILE_SIZE;
      const oy = ty * TILE_SIZE;

      // Ground drop shadow below wall
      if (tileAt(tiles, tx, ty + 1) !== 'wall') {
        ctx.fillStyle = 'rgba(16, 24, 40, 0.25)';
        ctx.fillRect(ox, oy + TILE_SIZE, TILE_SIZE, 4);
      }

      // Wall stone body
      ctx.fillStyle = p.outline;
      ctx.fillRect(ox, oy - 6, TILE_SIZE, TILE_SIZE + 6);
      ctx.fillStyle = p.stoneMid;
      ctx.fillRect(ox + 1, oy - 5, TILE_SIZE - 2, TILE_SIZE + 4);

      // Sunlit rampart walkway top
      ctx.fillStyle = p.stoneLight;
      ctx.fillRect(ox + 1, oy - 5, TILE_SIZE - 2, 5);
      ctx.fillStyle = p.stoneHi;
      ctx.fillRect(ox + 1, oy - 5, TILE_SIZE - 2, 1);

      // Battlement merlons on horizontal wall sections
      const isHoriz = ty === 7 || ty === 24;
      if (isHoriz) {
        ctx.fillStyle = p.outline;
        ctx.fillRect(ox + 1, oy - 9, 6, 4);
        ctx.fillRect(ox + 9, oy - 9, 6, 4);
        ctx.fillStyle = p.stoneLight;
        ctx.fillRect(ox + 2, oy - 8, 4, 3);
        ctx.fillRect(ox + 10, oy - 8, 4, 3);
        ctx.fillStyle = p.stoneHi;
        ctx.fillRect(ox + 2, oy - 8, 4, 1);
        ctx.fillRect(ox + 10, oy - 8, 4, 1);
        if (p.roofCapSnow) {
          ctx.fillStyle = p.roofCapSnow;
          ctx.fillRect(ox + 2, oy - 9, 4, 2);
          ctx.fillRect(ox + 10, oy - 9, 4, 2);
        }
      }

      // Ashlar stone brick courses on front face
      ctx.fillStyle = p.stoneDark;
      ctx.fillRect(ox + 1, oy + 4, TILE_SIZE - 2, 1);
      ctx.fillRect(ox + 1, oy + 9, TILE_SIZE - 2, 1);
      ctx.fillRect(ox + 1, oy + 14, TILE_SIZE - 2, 1);
      ctx.fillRect(ox + 7, oy, 1, 4);
      ctx.fillRect(ox + 4, oy + 5, 1, 4);
      ctx.fillRect(ox + 11, oy + 5, 1, 4);
      ctx.fillRect(ox + 8, oy + 10, 1, 4);
    }
  }

  groundCache.set(season, c);
  return c;
}

export function createAmbientParticles(count = 46): AmbientParticle[] {
  const list: AmbientParticle[] = [];
  for (let i = 0; i < count; i++) {
    list.push({
      x: Math.random() * MAP_W * TILE_SIZE,
      y: Math.random() * MAP_H * TILE_SIZE,
      vx: -6 - Math.random() * 10,
      vy: 8 + Math.random() * 12,
      size: Math.random() > 0.5 ? 2 : 1,
      phase: Math.random() * Math.PI * 2,
      alt: i % 2 === 0,
    });
  }
  return list;
}

export class KingdomRenderer {
  private lightCanvas: HTMLCanvasElement;
  private lightCtx: CanvasRenderingContext2D;

  constructor() {
    this.lightCanvas = document.createElement('canvas');
    this.lightCanvas.width = 640;
    this.lightCanvas.height = 480;
    const ctx = this.lightCanvas.getContext('2d');
    if (!ctx) throw new Error('Light canvas unavailable');
    this.lightCtx = ctx;
  }

  render(params: {
    ctx: CanvasRenderingContext2D;
    viewportW: number;
    viewportH: number;
    world: KingdomWorld;
    player: PlayerState;
    playerClass: AdventurerClass;
    season: KingdomSeason;
    timeMode: KingdomTimeMode;
    reducedMotion: boolean;
    nowMs: number;
    nearbyAtelier: AtelierProject | null;
    warp: WarpEffect | null;
    particles: AmbientParticle[];
  }) {
    const {
      ctx,
      viewportW,
      viewportH,
      world,
      player,
      playerClass,
      season,
      timeMode,
      reducedMotion,
      nowMs,
      nearbyAtelier,
      warp,
      particles,
    } = params;

    const night = timeMode === 'night';
    const scale = viewportW < 720 ? 2 : 3;
    const worldPxW = MAP_W * TILE_SIZE;
    const worldPxH = MAP_H * TILE_SIZE;

    // Smooth camera centered on player, clamped neatly to world bounds
    const targetCamX = player.tileX * TILE_SIZE * scale - viewportW / 2;
    const targetCamY = player.tileY * TILE_SIZE * scale - viewportH / 2;
    const maxCamX = Math.max(0, worldPxW * scale - viewportW);
    const maxCamY = Math.max(0, worldPxH * scale - viewportH);
    const camX = Math.round(Math.max(0, Math.min(maxCamX, targetCamX)));
    const camY = Math.round(Math.max(0, Math.min(maxCamY, targetCamY)));

    const toScreenX = (artX: number) => Math.round(artX * scale - camX);
    const toScreenY = (artY: number) => Math.round(artY * scale - camY);

    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = night ? '#0e1329' : '#2a5a2e';
    ctx.fillRect(0, 0, viewportW, viewportH);

    // 1. Static auto-tiled ground canvas (single super-fast blit!)
    const ground = buildStaticGroundCanvas(world, season);
    const srcX = Math.max(0, Math.floor(camX / scale) - 1);
    const srcY = Math.max(0, Math.floor(camY / scale) - 1);
    const srcW = Math.min(worldPxW - srcX, Math.ceil(viewportW / scale) + 3);
    const srcH = Math.min(worldPxH - srcY, Math.ceil(viewportH / scale) + 3);
    ctx.drawImage(
      ground,
      srcX,
      srcY,
      srcW,
      srcH,
      Math.round(srcX * scale - camX),
      Math.round(srcY * scale - camY),
      srcW * scale,
      srcH * scale,
    );

    // 2. Animated water shimmer ripples along river
    const p = SEASON_PALETTES[season];
    const waveTick = reducedMotion ? 0 : Math.floor(nowMs / 240);
    ctx.fillStyle = p.waterLight;
    for (let ty = Math.max(0, Math.floor(srcY / TILE_SIZE)); ty < Math.min(MAP_H, Math.ceil((srcY + srcH) / TILE_SIZE)); ty++) {
      for (let tx = 28; tx <= 34; tx++) {
        if (world.tiles[ty]?.[tx] !== 'water') continue;
        const shift = (waveTick + tx * 2 + ty) % 10;
        const wy = ty * TILE_SIZE + 4 + ((tx * 3 + ty * 5) % 8);
        const wx = tx * TILE_SIZE + 4 + (shift % 5);
        ctx.fillRect(toScreenX(wx), toScreenY(wy), 4 * scale, scale);
        if ((ty + waveTick) % 4 === 0) {
          ctx.fillStyle = p.waterFoam;
          ctx.fillRect(toScreenX(wx + 1), toScreenY(wy + 4), 2 * scale, scale);
          ctx.fillStyle = p.waterLight;
        }
      }
    }

    // 3. Collect all Y-sorted drawables (trees, buildings, towers, fountain, props, NPC, player)
    const pack = getSpritePack(season, night);
    const drawables: Array<{ footY: number; draw: () => void }> = [];

    // Watchtowers
    for (const tw of world.towers) {
      const footY = (tw.tileY + 1.95) * TILE_SIZE;
      drawables.push({
        footY,
        draw: () => {
          const sx = toScreenX(tw.tileX * TILE_SIZE);
          const sy = toScreenY(footY - pack.castleTower.height);
          ctx.drawImage(
            pack.castleTower,
            sx,
            sy,
            pack.castleTower.width * scale,
            pack.castleTower.height * scale,
          );
        },
      });
    }

    // Castle Gate Left & Right Pillars
    const gateFootY = (world.gateTileY + 0.95) * TILE_SIZE;
    drawables.push(
      {
        footY: gateFootY,
        draw: () => {
          ctx.drawImage(
            pack.castleGateLeft,
            toScreenX(15.5 * TILE_SIZE),
            toScreenY(gateFootY - pack.castleGateLeft.height),
            pack.castleGateLeft.width * scale,
            pack.castleGateLeft.height * scale,
          );
        },
      },
      {
        footY: gateFootY,
        draw: () => {
          ctx.drawImage(
            pack.castleGateRight,
            toScreenX(18.5 * TILE_SIZE),
            toScreenY(gateFootY - pack.castleGateRight.height),
            pack.castleGateRight.width * scale,
            pack.castleGateRight.height * scale,
          );
        },
      },
    );

    // 4 Atelier Buildings + Central Chronicle Monument
    const smokePhase = reducedMotion ? 0 : nowMs / 1000;
    for (const atelier of KINGDOM_ATELIERS) {
      if (atelier.kind === 'atelier') {
        const sprite = pack.ateliers[atelier.roofTone];
        const footY = (atelier.tileY + 3.95) * TILE_SIZE;
        drawables.push({
          footY,
          draw: () => {
            const bx = atelier.tileX * TILE_SIZE;
            const by = atelier.tileY * TILE_SIZE;
            ctx.drawImage(sprite, toScreenX(bx), toScreenY(by), sprite.width * scale, sprite.height * scale);

            // Gentle pixel chimney smoke puffs
            if (!reducedMotion) {
              for (let s = 0; s < 3; s++) {
                const cycle = (smokePhase * 0.55 + s * 0.33 + atelier.tileX * 0.1) % 1;
                const px = bx + 50 + Math.sin(cycle * 5) * 2.5;
                const py = by + 2 - cycle * 12;
                const alpha = (1 - cycle) * 0.55;
                const sz = cycle > 0.5 ? 3 : 2;
                ctx.fillStyle = `rgba(245, 248, 255, ${alpha.toFixed(2)})`;
                ctx.fillRect(toScreenX(px), toScreenY(py), sz * scale, sz * scale);
              }
            }
          },
        });
      } else {
        const footY = (atelier.tileY + 1.95) * TILE_SIZE;
        drawables.push({
          footY,
          draw: () => {
            ctx.drawImage(
              pack.monument,
              toScreenX(atelier.tileX * TILE_SIZE),
              toScreenY(footY - pack.monument.height),
              pack.monument.width * scale,
              pack.monument.height * scale,
            );
          },
        });
      }
    }

    // Animated Central Water Fountain
    const fountainFrame = reducedMotion ? 0 : Math.floor(nowMs / 190) % pack.fountainFrames.length;
    const fountainSprite = pack.fountainFrames[fountainFrame];
    const fountainFootY = (world.fountain.tileY + 1.8) * TILE_SIZE;
    drawables.push({
      footY: fountainFootY,
      draw: () => {
        ctx.drawImage(
          fountainSprite,
          toScreenX(world.fountain.tileX * TILE_SIZE),
          toScreenY(fountainFootY - fountainSprite.height),
          fountainSprite.width * scale,
          fountainSprite.height * scale,
        );
      },
    });

    // World Props (trees, lamps, benches, rocks, signposts, barrels)
    for (const prop of world.props) {
      const sprite =
        prop.kind === 'roundTree'
          ? pack.roundTree
          : prop.kind === 'blossomTree'
            ? pack.blossomTree
            : prop.kind === 'pineTree'
              ? pack.pineTree
              : prop.kind === 'lamp'
                ? pack.streetLamp
                : prop.kind === 'signpost'
                  ? pack.signpost
                  : prop.kind === 'bench'
                    ? pack.bench
                    : prop.kind === 'barrel'
                      ? pack.barrel
                      : pack.rock;
      const footY = prop.tileY * TILE_SIZE;
      drawables.push({
        footY,
        draw: () => {
          const ax = prop.tileX * TILE_SIZE - sprite.width / 2;
          const ay = footY - sprite.height + 2;
          ctx.drawImage(sprite, toScreenX(ax), toScreenY(ay), sprite.width * scale, sprite.height * scale);
        },
      });
    }

    // Friendly Guild Archivist NPC
    const npcBob: 0 | 1 = reducedMotion ? 0 : (Math.floor(nowMs / 650) % 2 as 0 | 1);
    const npcSprite = getNpcSprite(npcBob);
    const npcFootY = world.npc.tileY * TILE_SIZE;
    drawables.push({
      footY: npcFootY,
      draw: () => {
        ctx.drawImage(
          npcSprite,
          toScreenX(world.npc.tileX * TILE_SIZE - npcSprite.width / 2),
          toScreenY(npcFootY - npcSprite.height + 2),
          npcSprite.width * scale,
          npcSprite.height * scale,
        );
      },
    });

    // Playable Adventurer!
    const walkStep: 0 | 1 | 2 = !player.moving
      ? 0
      : (([0, 1, 0, 2][Math.floor(player.walkPhase) % 4]) as 0 | 1 | 2);
    const playerSprite = getCharacterSprite(playerClass, player.facing, walkStep);
    const playerFootY = player.tileY * TILE_SIZE;
    drawables.push({
      footY: playerFootY,
      draw: () => {
        ctx.drawImage(
          playerSprite,
          toScreenX(player.tileX * TILE_SIZE - playerSprite.width / 2),
          toScreenY(playerFootY - playerSprite.height + 2),
          playerSprite.width * scale,
          playerSprite.height * scale,
        );
      },
    });

    drawables.sort((a, b) => a.footY - b.footY);
    for (const item of drawables) {
      item.draw();
    }

    // 4. Castle Gate Upper Archway (drawn OVER player so you walk under the stone arch!)
    ctx.drawImage(
      pack.castleGateTop,
      toScreenX(16.0 * TILE_SIZE),
      toScreenY(22.75 * TILE_SIZE),
      pack.castleGateTop.width * scale,
      pack.castleGateTop.height * scale,
    );

    // 5. Portal Warp Effect (swirling cyan/gold magic rings on destination!)
    if (warp) {
      const progress = Math.min(1, (nowMs - warp.startedAt) / warp.durationMs);
      const cx = toScreenX(warp.toX * TILE_SIZE);
      const cy = toScreenY((warp.toY - 0.5) * TILE_SIZE);
      const alpha = 1 - progress;
      const radius = (8 + progress * 22) * scale;
      ctx.save();
      ctx.strokeStyle = `rgba(125, 211, 252, ${alpha.toFixed(2)})`;
      ctx.lineWidth = scale * 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = `rgba(250, 204, 21, ${(alpha * 0.9).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 0.62, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 8; i++) {
        const ang = progress * Math.PI * 4 + (i * Math.PI) / 4;
        const px = cx + Math.cos(ang) * radius * 0.85;
        const py = cy + Math.sin(ang) * radius * 0.55 - progress * 14 * scale;
        ctx.fillStyle = i % 2 === 0 ? `rgba(255, 240, 150, ${alpha.toFixed(2)})` : `rgba(125, 240, 255, ${alpha.toFixed(2)})`;
        ctx.fillRect(Math.round(px), Math.round(py), 2 * scale, 2 * scale);
      }
      ctx.restore();
    }

    // 6. Seasonal Atmospheric Particles (Cherry blossoms / Pollen / Autumn leaves / Snow)
    if (!reducedMotion) {
      for (const pt of particles) {
        const sx = toScreenX(pt.x);
        const sy = toScreenY(pt.y);
        if (sx < -12 || sx > viewportW + 12 || sy < -12 || sy > viewportH + 12) continue;
        ctx.fillStyle = pt.alt ? p.ambientParticleAlt : p.ambientParticleColor;
        const s = pt.size * scale;
        ctx.fillRect(sx, sy, s, s);
      }
    }

    // 7. Offscreen Night Lightmap Compositing (The Castle Kingdom Night Atmosphere!)
    if (night) {
      if (this.lightCanvas.width !== viewportW || this.lightCanvas.height !== viewportH) {
        this.lightCanvas.width = viewportW;
        this.lightCanvas.height = viewportH;
      }
      const lctx = this.lightCtx;
      lctx.clearRect(0, 0, viewportW, viewportH);
      lctx.globalCompositeOperation = 'source-over';
      lctx.fillStyle = 'rgba(13, 18, 48, 0.72)';
      lctx.fillRect(0, 0, viewportW, viewportH);

      // Punch warm light circles out of the night shadow
      lctx.globalCompositeOperation = 'destination-out';
      const flickerWave = reducedMotion ? 1 : 0.94 + Math.sin(nowMs * 0.008) * 0.06;

      const punchLight = (tx: number, ty: number, radiusTiles: number, flicker = false) => {
        const lx = toScreenX(tx * TILE_SIZE);
        const ly = toScreenY(ty * TILE_SIZE);
        const r = radiusTiles * TILE_SIZE * scale * (flicker ? flickerWave : 1);
        if (lx + r < 0 || lx - r > viewportW || ly + r < 0 || ly - r > viewportH) return;
        const grad = lctx.createRadialGradient(lx, ly, r * 0.08, lx, ly, r);
        grad.addColorStop(0, 'rgba(0,0,0,1)');
        grad.addColorStop(0.55, 'rgba(0,0,0,0.62)');
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        lctx.fillStyle = grad;
        lctx.beginPath();
        lctx.arc(lx, ly, r, 0, Math.PI * 2);
        lctx.fill();
      };

      // Player personal lantern aura
      punchLight(player.tileX, player.tileY - 0.5, 4.1, true);
      // World lamps, torches, and glowing shop windows
      for (const ls of world.lights) {
        punchLight(ls.tileX, ls.tileY, ls.radius, ls.flicker);
      }

      // Composite dark blue night blanket onto main canvas
      ctx.drawImage(this.lightCanvas, 0, 0);

      // Add subtle warm amber glow halos around lamps & player
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const drawWarmHalo = (tx: number, ty: number, radiusTiles: number, strength = 0.24) => {
        const lx = toScreenX(tx * TILE_SIZE);
        const ly = toScreenY(ty * TILE_SIZE);
        const r = radiusTiles * TILE_SIZE * scale;
        if (lx + r < 0 || lx - r > viewportW || ly + r < 0 || ly - r > viewportH) return;
        const grad = ctx.createRadialGradient(lx, ly, 2, lx, ly, r);
        grad.addColorStop(0, `rgba(255, 214, 110, ${strength})`);
        grad.addColorStop(0.5, `rgba(255, 174, 72, ${(strength * 0.35).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(255, 160, 50, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(lx, ly, r, 0, Math.PI * 2);
        ctx.fill();
      };

      drawWarmHalo(player.tileX, player.tileY - 0.5, 3.0, 0.22);
      for (const ls of world.lights) {
        drawWarmHalo(ls.tileX, ls.tileY, ls.radius * 0.78, ls.flicker ? 0.26 : 0.16);
      }

      // Twinkling golden night fireflies
      if (!reducedMotion) {
        for (let i = 0; i < 16; i++) {
          const fx = (8 + ((i * 7.3) % 28)) * TILE_SIZE + Math.sin(nowMs * 0.0011 + i * 2) * 14;
          const fy = (9 + ((i * 5.7) % 21)) * TILE_SIZE + Math.cos(nowMs * 0.0014 + i) * 10;
          const pulse = 0.35 + 0.65 * Math.abs(Math.sin(nowMs * 0.003 + i * 1.7));
          ctx.fillStyle = `rgba(255, 240, 140, ${pulse.toFixed(2)})`;
          ctx.fillRect(toScreenX(fx), toScreenY(fy), scale, scale);
        }
      }
      ctx.restore();
    }

    // 8. Floating Crisp Pixel Nameplates over Atelier Roofs & Nearby Interaction Cue
    ctx.save();
    ctx.font = `700 ${scale === 3 ? 13 : 11}px 'Galmuri9', 'Pretendard Variable', monospace`;
    ctx.textBaseline = 'middle';
    for (const atelier of KINGDOM_ATELIERS) {
      const isNear = nearbyAtelier?.id === atelier.id;
      const anchorX =
        atelier.kind === 'atelier'
          ? (atelier.tileX + 2.0) * TILE_SIZE
          : (atelier.tileX + 1.0) * TILE_SIZE;
      const anchorY =
        atelier.kind === 'atelier'
          ? atelier.tileY * TILE_SIZE + 5
          : atelier.tileY * TILE_SIZE - 4;
      const sx = toScreenX(anchorX);
      const sy = toScreenY(anchorY);
      if (sx < -120 || sx > viewportW + 120 || sy < -40 || sy > viewportH + 40) continue;

      const label = atelier.shortLabel;
      const metrics = ctx.measureText(label);
      const padX = 10;
      const dotSpace = 12;
      const boxW = Math.round(metrics.width + padX * 2 + dotSpace);
      const boxH = scale === 3 ? 26 : 22;
      const bx = Math.round(sx - boxW / 2);
      const by = Math.round(sy - boxH / 2);

      // Dark indigo RPG tag with crisp accent bar (inspired by Castle Kingdom's floating tags)
      ctx.fillStyle = isNear ? 'rgba(30, 26, 56, 0.96)' : 'rgba(20, 22, 42, 0.88)';
      ctx.fillRect(bx, by, boxW, boxH);
      ctx.strokeStyle = isNear ? '#f4c542' : '#4a4e73';
      ctx.lineWidth = isNear ? 2 : 1;
      ctx.strokeRect(bx + 0.5, by + 0.5, boxW - 1, boxH - 1);

      // Left colored accent stripe
      ctx.fillStyle = atelier.accent;
      ctx.fillRect(bx + 2, by + 2, 4, boxH - 4);

      ctx.fillStyle = isNear ? '#fff8d6' : '#eef2ff';
      ctx.fillText(label, bx + padX + 4, by + boxH / 2 + 1);
    }

    // Castle Gate overhead banner tag when approaching from south
    const gateLabelX = toScreenX(17.5 * TILE_SIZE);
    const gateLabelY = toScreenY(22.25 * TILE_SIZE);
    if (gateLabelY > 20 && gateLabelY < viewportH - 20) {
      const gateText = '풀스택 성채 · 아틀리에 4곳';
      const gw = Math.round(ctx.measureText(gateText).width + 20);
      const gx = Math.round(gateLabelX - gw / 2);
      const gy = Math.round(gateLabelY - 12);
      ctx.fillStyle = 'rgba(22, 20, 44, 0.86)';
      ctx.fillRect(gx, gy, gw, 24);
      ctx.strokeStyle = '#c8a65a';
      ctx.lineWidth = 1;
      ctx.strokeRect(gx + 0.5, gy + 0.5, gw - 1, 23);
      ctx.fillStyle = '#fde68a';
      ctx.fillText(gateText, gx + 10, gy + 13);
    }

    ctx.restore();
  }
}
