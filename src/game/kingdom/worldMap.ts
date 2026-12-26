import { KINGDOM_ATELIERS, type AtelierProject } from './portfolioData';

export const MAP_W = 42;
export const MAP_H = 34;
export const TILE_SIZE = 16;

export type GroundTile = 'grass' | 'road' | 'cobble' | 'water' | 'bridge' | 'wheat' | 'wall';

export interface WorldProp {
  id: string;
  kind: 'roundTree' | 'blossomTree' | 'pineTree' | 'lamp' | 'signpost' | 'rock' | 'bench' | 'barrel';
  /** Anchor position in tile coordinates (horizontal center, vertical feet). */
  tileX: number;
  tileY: number;
  solid?: { rx: number; ry: number; offsetY?: number };
}

export interface RectCollider {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface LightSource {
  tileX: number;
  tileY: number;
  radius: number;
  flicker?: boolean;
}

export interface KingdomWorld {
  tiles: GroundTile[][];
  props: WorldProp[];
  colliders: RectCollider[];
  lights: LightSource[];
  towers: Array<{ tileX: number; tileY: number }>;
  gateCenterTileX: number;
  gateTileY: number;
  fountain: { tileX: number; tileY: number };
  npc: { tileX: number; tileY: number; name: string; lines: string[] };
}

function riverRangeAt(_y: number): [number, number] {
  return [30, 32];
}

function createKingdomWorld(): KingdomWorld {
  const tiles: GroundTile[][] = Array.from({ length: MAP_H }, () =>
    Array.from({ length: MAP_W }, () => 'grass' as GroundTile),
  );

  // 1. River running north-to-south on the east side
  for (let y = 0; y < MAP_H; y++) {
    const [rMin, rMax] = riverRangeAt(y);
    for (let x = rMin; x <= rMax; x++) {
      tiles[y][x] = 'water';
    }
  }

  // 2. Golden wheat fields in outer southwest & northwest meadows
  for (let y = 28; y <= 31; y++) {
    for (let x = 4; x <= 8; x++) tiles[y][x] = 'wheat';
    for (let x = 10; x <= 13; x++) tiles[y][x] = 'wheat';
  }
  for (let y = 11; y <= 15; y++) {
    for (let x = 1; x <= 4; x++) tiles[y][x] = 'wheat';
  }
  for (let y = 18; y <= 22; y++) {
    for (let x = 35; x <= 38; x++) tiles[y][x] = 'wheat';
  }

  // 3. Outer sandy dirt road (kingdom highway + gate approach)
  for (let x = 2; x <= 39; x++) {
    tiles[26][x] = 'road';
    tiles[27][x] = 'road';
  }
  for (let y = 24; y <= 26; y++) {
    for (let x = 16; x <= 18; x++) {
      tiles[y][x] = 'road';
    }
  }
  // Scenic western spur road
  for (let y = 16; y <= 26; y++) {
    tiles[y][4] = 'road';
    tiles[y][5] = 'road';
  }

  // 4. Wooden plank bridge spanning the east river (exact river width + bank abutments)
  for (let y = 26; y <= 27; y++) {
    for (let x = 30; x <= 32; x++) {
      tiles[y][x] = 'bridge';
    }
  }

  // 5. Cobblestone courtyard avenues & plazas inside the castle
  for (let y = 9; y <= 24; y++) {
    for (let x = 16; x <= 18; x++) {
      tiles[y][x] = 'cobble';
    }
  }
  // Upper & lower horizontal avenues in front of ateliers
  for (let x = 9; x <= 25; x++) {
    tiles[14][x] = 'cobble';
    tiles[15][x] = 'cobble';
    tiles[21][x] = 'cobble';
    tiles[22][x] = 'cobble';
  }
  // Central monument & fountain plaza
  for (let y = 10; y <= 19; y++) {
    for (let x = 15; x <= 19; x++) {
      tiles[y][x] = 'cobble';
    }
  }
  // Perimeter courtyard walkways behind/beside ateliers
  for (let y = 14; y <= 22; y++) {
    tiles[y][9] = 'cobble';
    tiles[y][25] = 'cobble';
  }

  // 6. Crenellated Castle Walls (x=7..27, y=7..24, open gate at x=16..18, y=24)
  for (let x = 7; x <= 27; x++) {
    tiles[7][x] = 'wall';
    if (x < 16 || x > 18) {
      tiles[24][x] = 'wall';
    }
  }
  for (let y = 8; y <= 23; y++) {
    tiles[y][7] = 'wall';
    tiles[y][27] = 'wall';
  }

  const towers = [
    { tileX: 6.5, tileY: 6.5 },
    { tileX: 26.5, tileY: 6.5 },
    { tileX: 6.5, tileY: 23.5 },
    { tileX: 26.5, tileY: 23.5 },
  ];

  // 7. Props: lush outer forest, blossoms, courtyard lamps, benches, rocks, signposts
  const props: WorldProp[] = [];
  let propIdx = 0;
  const addProp = (
    kind: WorldProp['kind'],
    tileX: number,
    tileY: number,
    solid?: WorldProp['solid'],
  ) => {
    props.push({ id: `${kind}-${propIdx++}`, kind, tileX, tileY, solid });
  };

  // Streetlamps (each also registers a warm night light!)
  const lampCoords: Array<[number, number]> = [
    [9.5, 14.3],
    [15.2, 14.3],
    [19.8, 14.3],
    [25.5, 14.3],
    [9.5, 21.3],
    [15.2, 21.3],
    [19.8, 21.3],
    [25.5, 21.3],
    [15.2, 25.8],
    [19.8, 25.8],
    [28.5, 25.5],
    [34.3, 25.5],
  ];
  for (const [lx, ly] of lampCoords) {
    addProp('lamp', lx, ly, { rx: 0.25, ry: 0.2 });
  }

  // Courtyard benches, signposts & barrels
  addProp('bench', 14.5, 10.6, { rx: 0.65, ry: 0.25 });
  addProp('bench', 20.5, 10.6, { rx: 0.65, ry: 0.25 });
  addProp('signpost', 14.1, 25.4, { rx: 0.25, ry: 0.2 });
  addProp('signpost', 28.4, 28.3, { rx: 0.25, ry: 0.2 });
  addProp('barrel', 14.5, 13.7, { rx: 0.3, ry: 0.25 });
  addProp('barrel', 20.4, 20.7, { rx: 0.3, ry: 0.25 });

  // Inner courtyard ornamental trees (framing corners without blocking paths or nameplates)
  addProp('blossomTree', 8.9, 10.2, { rx: 0.45, ry: 0.35 });
  addProp('blossomTree', 26.0, 10.2, { rx: 0.45, ry: 0.35 });
  addProp('roundTree', 8.9, 17.5, { rx: 0.45, ry: 0.35 });
  addProp('pineTree', 26.0, 17.5, { rx: 0.4, ry: 0.3 });

  // North forest backdrop behind castle walls
  const northTrees: Array<[WorldProp['kind'], number, number]> = [
    ['pineTree', 3.0, 4.5],
    ['roundTree', 5.5, 4.2],
    ['blossomTree', 9.2, 4.8],
    ['pineTree', 12.0, 4.0],
    ['roundTree', 14.8, 4.6],
    ['pineTree', 17.5, 3.8],
    ['blossomTree', 20.4, 4.7],
    ['roundTree', 23.5, 4.2],
    ['pineTree', 26.5, 4.0],
    ['roundTree', 28.8, 4.8],
    ['pineTree', 35.5, 4.6],
    ['blossomTree', 38.2, 5.2],
  ];
  // West meadow & woodland framing
  const westTrees: Array<[WorldProp['kind'], number, number]> = [
    ['pineTree', 2.2, 8.2],
    ['roundTree', 5.2, 9.0],
    ['blossomTree', 2.4, 18.0],
    ['pineTree', 2.0, 21.0],
    ['roundTree', 5.8, 21.8],
    ['pineTree', 2.2, 24.4],
    ['roundTree', 2.4, 29.8],
    ['blossomTree', 14.8, 29.8],
    ['pineTree', 19.8, 29.8],
    ['roundTree', 23.0, 29.6],
    ['blossomTree', 26.2, 29.5],
    ['pineTree', 28.2, 31.2],
  ];
  // East riverbank & cherry blossom overlook grove
  const eastTrees: Array<[WorldProp['kind'], number, number]> = [
    ['pineTree', 28.8, 10.4],
    ['blossomTree', 28.8, 14.6],
    ['roundTree', 28.8, 19.6],
    ['pineTree', 28.8, 22.8],
    ['roundTree', 35.0, 9.5],
    ['blossomTree', 37.8, 11.2],
    ['pineTree', 35.2, 14.2],
    ['blossomTree', 38.5, 15.8],
    ['blossomTree', 35.8, 24.4],
    ['roundTree', 38.8, 24.6],
    ['blossomTree', 35.2, 29.6],
    ['pineTree', 38.0, 30.2],
    ['roundTree', 33.4, 31.4],
  ];

  for (const [kind, tx, ty] of [...northTrees, ...westTrees, ...eastTrees]) {
    addProp(kind, tx, ty, { rx: 0.45, ry: 0.32 });
  }

  // Decorative mossy boulders
  const rocks: Array<[number, number]> = [
    [6.1, 13.5],
    [14.2, 27.9],
    [24.4, 28.5],
    [34.6, 23.6],
    [28.6, 17.0],
  ];
  for (const [rx, ry] of rocks) {
    addProp('rock', rx, ry, { rx: 0.4, ry: 0.25 });
  }

  // 8. Build precise collision list (in tile units)
  const colliders: RectCollider[] = [];

  // Map outer border safety walls
  colliders.push(
    { x: -1, y: -1, w: MAP_W + 2, h: 2 },
    { x: -1, y: MAP_H - 1, w: MAP_W + 2, h: 2 },
    { x: -1, y: 0, w: 2, h: MAP_H },
    { x: MAP_W - 1, y: 0, w: 2, h: MAP_H },
  );

  // Tile colliders (water, walls)
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      const t = tiles[y][x];
      if (t === 'water' || t === 'wall') {
        colliders.push({ x, y, w: 1, h: 1 });
      }
    }
  }

  // Gate flanking pillars (tight on outer edges of x=16 and x=18 so center 2 tiles stay spacious!)
  colliders.push(
    { x: 15.8, y: 23.7, w: 0.6, h: 1.0 },
    { x: 18.6, y: 23.7, w: 0.6, h: 1.0 },
  );

  // Corner watchtower footprints
  for (const tw of towers) {
    colliders.push({ x: tw.tileX, y: tw.tileY + 0.4, w: 2, h: 1.6 });
  }

  // Atelier building footprints (solid on lower 3 rows so player walks cleanly in front & slightly behind eaves)
  for (const atelier of KINGDOM_ATELIERS) {
    if (atelier.kind === 'atelier') {
      colliders.push({
        x: atelier.tileX + 0.35,
        y: atelier.tileY + 1.4,
        w: 3.3,
        h: 2.35,
      });
    } else {
      // Monument pedestal
      colliders.push({
        x: atelier.tileX + 0.25,
        y: atelier.tileY + 0.7,
        w: 1.5,
        h: 1.2,
      });
    }
  }

  // Central fountain
  const fountain = { tileX: 16.5, tileY: 10.2 };
  colliders.push({
    x: fountain.tileX + 0.2,
    y: fountain.tileY + 0.6,
    w: 1.6,
    h: 1.15,
  });

  // Prop trunks / bases
  for (const prop of props) {
    if (prop.solid) {
      colliders.push({
        x: prop.tileX - prop.solid.rx,
        y: prop.tileY - prop.solid.ry + (prop.solid.offsetY ?? 0),
        w: prop.solid.rx * 2,
        h: prop.solid.ry * 2,
      });
    }
  }

  // 9. Night Light Sources (streetlamps, gate torches, atelier windows, monument)
  const lights: LightSource[] = [];
  for (const [lx, ly] of lampCoords) {
    lights.push({ tileX: lx, tileY: ly - 1.0, radius: 3.6, flicker: true });
  }
  // Castle gate torches
  lights.push(
    { tileX: 16.2, tileY: 23.8, radius: 3.2, flicker: true },
    { tileX: 18.8, tileY: 23.8, radius: 3.2, flicker: true },
  );
  // Atelier warm glowing windows & doors
  for (const atelier of KINGDOM_ATELIERS) {
    if (atelier.kind === 'atelier') {
      lights.push({
        tileX: atelier.tileX + 1.2,
        tileY: atelier.tileY + 3.0,
        radius: 3.0,
      });
      lights.push({
        tileX: atelier.tileX + 2.6,
        tileY: atelier.tileY + 3.2,
        radius: 2.5,
      });
    } else {
      lights.push({
        tileX: atelier.tileX + 1.0,
        tileY: atelier.tileY + 1.0,
        radius: 2.8,
      });
    }
  }

  return {
    tiles,
    props,
    colliders,
    lights,
    towers,
    gateCenterTileX: 17.5,
    gateTileY: 24,
    fountain,
    npc: {
      tileX: 15.2,
      tileY: 18.2,
      name: '성채 안내인',
      lines: [
        '풀스택 성채 파일럿 구역에 오신 걸 환영합니다!',
        '네 곳의 아틀리에에 걸어 들어가거나, 오른쪽 프로젝트 목록에서 바로 워프할 수 있어요.',
      ],
    },
  };
}

let cachedWorld: KingdomWorld | null = null;

export function getKingdomWorld(): KingdomWorld {
  if (!cachedWorld) cachedWorld = createKingdomWorld();
  return cachedWorld;
}

export function isBlocked(world: KingdomWorld, tileX: number, tileY: number): boolean {
  const halfW = 0.28;
  const halfH = 0.22;
  const px1 = tileX - halfW;
  const py1 = tileY - halfH;
  const px2 = tileX + halfW;
  const py2 = tileY + halfH;
  for (const c of world.colliders) {
    if (px1 < c.x + c.w && px2 > c.x && py1 < c.y + c.h && py2 > c.y) {
      return true;
    }
  }
  return false;
}

export function getZoneName(tileX: number, tileY: number): { title: string; subtitle: string } {
  if (tileX >= 8 && tileX <= 26 && tileY >= 8 && tileY <= 23.8) {
    return { title: '풀스택 성채', subtitle: '아틀리에 4곳 · 중앙 광장' };
  }
  if (tileX >= 28.5 && tileY >= 24.5 && tileY <= 29) {
    return { title: '동쪽 강변 다리', subtitle: '벚꽃 언덕으로 이어지는 길' };
  }
  if (tileX >= 33) {
    return { title: '동쪽 벚꽃 언덕', subtitle: '강 건너 전망대' };
  }
  if (tileY > 24 && tileX < 14) {
    return { title: '황금 밀밭 길', subtitle: '성채 남서쪽 초원' };
  }
  return { title: '성채 남쪽 성문 길', subtitle: '풀스택 성채 입구' };
}

export function findNearbyAtelier(tileX: number, tileY: number): AtelierProject | null {
  let best: AtelierProject | null = null;
  let bestDist = Infinity;
  for (const atelier of KINGDOM_ATELIERS) {
    const dx = tileX - atelier.doorTileX;
    const dy = tileY - atelier.doorTileY;
    const dist = Math.hypot(dx, dy);
    const maxRange = atelier.kind === 'monument' ? 1.85 : 1.6;
    if (dist <= maxRange && dist < bestDist) {
      best = atelier;
      bestDist = dist;
    }
  }
  return best;
}
