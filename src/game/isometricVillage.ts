import type { PhaserHintSnapshot, PhaserSpriteSnapshot, PhaserWorldSnapshot } from './phaser/bridge';

// Logical coordinates stay in 32px tiles. This gives a 64×32 ground diamond,
// with room for an upright roof at the top and a cutaway soil edge at the bottom.
export const VILLAGE_HEADROOM = 64;
const SOIL_EDGE = 18;
const NATURE_SIZE = { oak: [40,48], orchard: [40,48], birch: [32,48], pine: [36,50], bush: [24,17], rock: [21,14], herbs: [22,15], reeds: [17,18] } as const;
// Small groves and clearings on blocked ground. Keep both exit roads open.
const GROVES: ReadonlyArray<readonly [keyof typeof NATURE_SIZE, number, number]> = [
  ['oak',0,2], ['birch',0,3], ['bush',0,5], ['orchard',3,0], ['birch',4,0], ['rock',6,0], ['pine',8,0],
  ['bush',15,0], ['birch',18,0], ['oak',19,0], ['rock',23,0], ['pine',26,0], ['pine',28,0],
  ['oak',29,1], ['birch',30,2], ['bush',29,2], ['oak',31,5], ['bush',31,7], ['rock',31,10],
  ['pine',31,13], ['orchard',31,14], ['bush',31,16], ['birch',30,20], ['oak',27,21], ['bush',26,21],
  ['rock',22,21], ['birch',17,21], ['oak',16,21], ['bush',14,21], ['pine',9,21], ['pine',7,21],
  ['rock',5,21], ['oak',2,20], ['birch',1,19], ['bush',0,17], ['pine',0,12],
  ['herbs',7,6], ['herbs',9,7], ['herbs',19,6], ['herbs',1,13],
  ['reeds',12,15], ['reeds',16,13], ['reeds',16,17],
] as const;

export function projectVillagePoint(x: number, y: number, logicalWorldHeight: number) {
  return { x: logicalWorldHeight + x - y, y: VILLAGE_HEADROOM + (x + y) / 2 };
}

export function getVillageProjectionSize(logicalWidth: number, logicalHeight: number) {
  return { width: logicalWidth + logicalHeight, height: (logicalWidth + logicalHeight) / 2 + VILLAGE_HEADROOM + SOIL_EDGE };
}

function groundCorners(x: number, y: number, w: number, h: number, mapHeight: number) {
  return [
    projectVillagePoint(x, y, mapHeight),
    projectVillagePoint(x + w, y, mapHeight),
    projectVillagePoint(x + w, y + h, mapHeight),
    projectVillagePoint(x, y + h, mapHeight),
  ];
}

function projectGround(sprite: PhaserSpriteSnapshot, mapHeight: number): PhaserSpriteSnapshot {
  const top = projectVillagePoint(sprite.x, sprite.y, mapHeight);
  return { ...sprite, x: top.x - sprite.height, y: top.y, width: sprite.width + sprite.height,
    height: (sprite.width + sprite.height) / 2, depth: 2, groundPlane: { width: sprite.width, height: sprite.height } };
}

function billboard(sprite: PhaserSpriteSnapshot, mapHeight: number, footY = sprite.y + sprite.height, priority = 0): PhaserSpriteSnapshot {
  const ground = projectVillagePoint(sprite.x + sprite.width / 2, footY, mapHeight);
  return { ...sprite, x: ground.x - sprite.width / 2, y: ground.y + sprite.y - footY,
    depth: 10 + ground.y * 10 / 32 + priority };
}

function villageEntity(sprite: PhaserSpriteSnapshot, mapHeight: number) {
  if (sprite.asset.startsWith('code-village:building:')) {
    // The south entrance is on the lit, left face. Art is anchored at its
    // threshold, and the walkable door cell sits immediately outside it.
    const kind = sprite.asset.split(':')[2];
    const scale = kind === 'market-stall' ? 2.25 : 2.5;
    const artHeight = kind === 'shop' ? 51 : 64;
    const door = projectVillagePoint(sprite.x + sprite.width / 2 + 16, sprite.y + sprite.height, mapHeight);
    return { ...sprite, x: door.x - 21 * scale, y: door.y - (artHeight - 7) * scale,
      width: 64 * scale, height: artHeight * scale, depth: 10 + door.y * 10 / 32 };
  }
  if (sprite.asset.startsWith('code-village:actor:')) {
    const feet = projectVillagePoint(sprite.x + sprite.width / 2, sprite.y + 16, mapHeight);
    return { ...sprite, x: feet.x - 18, y: feet.y - 46, width: 36, height: 48, depth: 10 + feet.y * 10 / 32 };
  }
  if (sprite.asset.startsWith('code-village:prop:')) {
    const tileHeight = sprite.id === 'entity-mailbox' ? 32 : sprite.height;
    const feet = projectVillagePoint(sprite.x + sprite.width / 2, sprite.y + sprite.height - tileHeight / 2, mapHeight);
    return { ...sprite, x: feet.x - sprite.width / 2, y: feet.y - sprite.height + 3, depth: 10 + feet.y * 10 / 32 };
  }
  return billboard(sprite, mapHeight);
}

function projectHint(hint: PhaserHintSnapshot, mapHeight: number, entities: PhaserSpriteSnapshot[]): PhaserHintSnapshot {
  const owner = hint.label && entities.find(e => 'nearby-' + e.id.slice(7) === hint.id && e.id.startsWith('entity-'));
  // Fixed buildings have large collision footprints. Mark the threshold the
  // player actually approaches, leaving the façade and its neighbours clear.
  const corners = owner && owner.asset.startsWith('code-village:building:')
    ? groundCorners(hint.x + hint.width / 2 + 8, hint.y + hint.height + 1, 16, 16, mapHeight)
    : groundCorners(hint.x, hint.y, hint.width, hint.height, mapHeight);
  const labelAt = owner ? { x: owner.x + owner.width / 2, y: owner.y + owner.height / 8 - 2 } : undefined;
  return { ...hint, x: corners[3].x, y: corners[0].y, width: corners[1].x - corners[3].x,
    height: corners[2].y - corners[0].y, depth: 3, corners, labelAt };
}

function houseEffect(sprite: PhaserSpriteSnapshot, buildings: PhaserSpriteSnapshot[]) {
  const effect = /^ambient-(farm|shop)-(smoke|window)$/.exec(sprite.id);
  if (!effect) return;
  const farm = effect[1] === 'farm';
  const house = buildings.find(item => item.id === (farm ? 'entity-farmhouse' : 'entity-workshop'));
  if (!house || !house.asset.startsWith('code-village:building:')) return;
  const scale = house.width / 64;
  if (effect[2] === 'window') return { ...sprite, x: house.x + 9 * scale, y: house.y + (farm ? 34 : 23) * scale,
    width: 7 * scale, height: (farm ? 9 : 6) * scale, depth: house.depth + 0.1 };
  const drift = Math.round((sprite.alpha ?? 0.5) * 8);
  return { ...sprite, x: house.x + (farm ? 31 : 33) * scale - 12 + drift,
    y: house.y + 8 * scale - 29 - drift / 2, width: 24, height: 32, depth: house.depth + 0.1 };
}

function villageTrees(snapshot: PhaserWorldSnapshot): PhaserSpriteSnapshot[] {
  if (!snapshot.mapAsset?.startsWith('code-village:map:')) return [];
  const season = snapshot.environment.season.id;
  return GROVES.map(([kind, col, row]) => {
    const variant = (col + 2 * row) % 3;
    const [nativeWidth, nativeHeight] = NATURE_SIZE[kind];
    const scale = 1.75 + variant / 8;
    const width = Math.round(nativeWidth * scale), height = Math.round(nativeHeight * scale);
    const base = projectVillagePoint((col + 0.5) * 32, (row + 0.5) * 32, snapshot.worldHeight);
    return { id: `grove-${col}-${row}`, asset: `code-village:nature:${kind}:${season}:${variant}`, x: base.x - width / 2, y: base.y - height,
      width, height, depth: 10 + base.y * 10 / 32 };
  });
}

function projectFences(fences: PhaserSpriteSnapshot[], mapHeight: number): PhaserSpriteSnapshot[] {
  const pieces = fences.map(piece => ({ piece, col: Math.floor((piece.x + piece.width / 2) / 32), row: Math.floor((piece.y + piece.height / 2) / 32) }));
  const cells = new Set(pieces.map(p => `${p.col},${p.row}`));
  return pieces.flatMap(({ piece, col, row }) => {
    const base = projectVillagePoint((col + 0.5) * 32, (row + 0.5) * 32, mapHeight);
    const depth = 10 + base.y * 10 / 32;
    const gate = piece.asset.endsWith('ranch-gate.png') || piece.asset.endsWith(':ranch-gate');
    const result = [{ id: piece.id, asset: `code-village:prop:iso-${gate ? 'gate' : 'post'}`,
      x: base.x - (gate ? 16 : 3), y: base.y - (gate ? 33 : 18),
      width: gate ? 32 : 6, height: gate ? 41 : 18, depth: depth + 0.1 }];
    // Each neighboring pair contributes one continuous pair of wooden rails.
    for (const [dx, dy, direction] of [[1, 0, 'east'], [0, 1, 'south']] as const) {
      if (!cells.has(`${col + dx},${row + dy}`)) continue;
      result.push({ id: `${piece.id}-${direction}`, asset: `code-village:prop:iso-rail-${direction}`,
        x: base.x - dy * 32, y: base.y - 18, width: 32, height: 34, depth });
    }
    return result;
  });
}

export function projectVillageSnapshot(snapshot: PhaserWorldSnapshot): PhaserWorldSnapshot {
  if (!snapshot.isometric || snapshot.region !== 'farm-village') return snapshot;
  const height = snapshot.worldHeight;
  const size = getVillageProjectionSize(snapshot.worldWidth, height);
  const playerFoot = snapshot.player.y + snapshot.player.height - (snapshot.player.footInset ?? 8);
  const entities = snapshot.entities.map(s => villageEntity(s, height));
  let player = billboard(snapshot.player, height, playerFoot, 0.2);
  if (player.asset.startsWith('code-village:actor:')) {
    const feet = projectVillagePoint(snapshot.player.x + snapshot.player.width / 2, playerFoot, height);
    const width = snapshot.player.width * 0.75;
    player = { ...player, width, height: 48, footInset: 2, x: feet.x - width / 2, y: feet.y - 46 };
  }
  return { ...snapshot, worldWidth: size.width, worldHeight: size.height,
    player,
    entities: [...entities, ...villageTrees(snapshot)],
    fences: projectFences(snapshot.fences, height),
    plots: snapshot.plots.map(p => ({ ...p, ground: projectGround(p.ground, height),
      crop: p.crop && billboard({ ...p.crop, y: p.ground.y + p.ground.height / 2 - p.crop.height }, height) })),
    animals: snapshot.animals.map(a => {
      const footY = a.body.y + a.body.height * 0.8;
      if (!a.body.asset.startsWith('code-village:animal:')) return { ...a, body: billboard(a.body, height, footY),
        product: a.product && billboard(a.product, height, footY, 1), mood: a.mood && billboard(a.mood, height, footY, 1) };
      const cow = a.body.asset.startsWith('code-village:animal:cow:');
      const feet = projectVillagePoint(a.body.x + a.body.width / 2, a.body.y + (cow ? 21 : 16), height);
      const width = cow ? 54 : 26, bodyHeight = cow ? 40 : 26;
      const depth = 10 + feet.y * 10 / 32;
      const badge = (s: PhaserSpriteSnapshot | undefined, dx: number) => s &&
        { ...s, x: feet.x + dx, y: feet.y - bodyHeight - 8, depth: depth + 1 };
      return { ...a, body: { ...a.body, x: feet.x - width / 2, y: feet.y - bodyHeight, width, height: bodyHeight, depth },
        product: badge(a.product, 3), mood: badge(a.mood, -13) };
    }),
    effects: snapshot.effects.map(s => {
      const attached = houseEffect(s, entities);
      if (attached) return attached;
      if (s.id.endsWith('-ground') || s.id.startsWith('entrance-') || s.id.endsWith('-ripple')) return projectGround(s, height);
      return billboard(s, height, s.y + s.height * 0.8, s.depth > 800 ? 10 : 0);
    }),
    hints: snapshot.hints.map(h => projectHint(h, height, entities)),
  };
}

function paintLanding(ctx: CanvasRenderingContext2D, x: number, y: number, direction: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(direction * 2, 2);
  const point = (u: number, v: number, z: number) => [Math.round(u + v), Math.round((v - u) / 2 - z)];
  const board = (u: number, span: number, color: string) => {
    ctx.fillStyle = color;
    for (let across = -8; across <= 8; across++) {
      for (let along = u; along < u + span; along++) {
        const [px, py] = point(along, across, 0);
        ctx.fillRect(px, py, 2, 1);
      }
    }
  };
  for (const u of [3, 25, 40]) for (const side of [-8, 8]) {
    const [px, py] = point(u, side, 0);
    ctx.fillStyle = '#645c49'; ctx.fillRect(px - 1, py, 3, 7);
    ctx.fillStyle = '#80b3ae'; ctx.fillRect(px - 2, py + 7, 6, 1);
  }
  for (let u = -3; u < 42; u += 4) {
    board(u, 4, '#795e45');
    board(u, 3, u % 3 ? '#bc9869' : '#c6a777');
    const [px, py] = point(u + 1, u % 5, 0);
    ctx.fillStyle = '#a17f59'; ctx.fillRect(px, py, 2, 1);
  }
  for (const u of [4, 24, 40]) {
    const [px, py] = point(u, -8, 0);
    ctx.fillStyle = '#705d4a'; ctx.fillRect(px, py - 7, 3, 8);
    ctx.fillStyle = '#d8ba85'; ctx.fillRect(px, py - 7, 3, 2);
    if (u === 40) break;
    const gap = u === 4 ? 20 : 16;
    for (let i = 2; i < gap; i++) {
      const [rx, ry] = point(u + i, -8, 5 - 2 * Math.sin(Math.PI * i / gap));
      ctx.fillStyle = '#8d7858'; ctx.fillRect(rx, ry, 2, 1);
    }
  }
  ctx.restore();
}

function paintVillageCoast(ctx: CanvasRenderingContext2D, width: number, height: number) {
  const size = getVillageProjectionSize(width, height);
  const west = {x: 0, y: VILLAGE_HEADROOM + height / 2};
  const tip = {x: width, y: VILLAGE_HEADROOM + (width + height) / 2};
  const east = {x: width + height, y: VILLAGE_HEADROOM + width / 2};
  ctx.fillStyle = '#56858b';
  ctx.fillRect(0, 0, size.width, size.height);
  // Wide stretches of quiet water between the small, broken wave crests.
  for (let row = 0; row * 27 < size.height; row++) {
    for (let col = 0; col * 51 < size.width; col++) {
      const noise = Math.imul(col + 47 * row + 23, 2654435761) >>> 0;
      const x = col * 51 + noise % 34, y = row * 27 + (noise >>> 11) % 23;
      const long = 6 + (noise >>> 18) % 18;
      ctx.fillStyle = noise % 3 === 0 ? '#70a0a0' : '#5d9093';
      ctx.fillRect(x, y, long, 2);
      ctx.fillRect(x + long - 2, y - 2, 5, 2);
      if (noise % 5 === 0) {ctx.fillStyle = '#88b0ab'; ctx.fillRect(x + 2, y, 6, 2);}
    }
  }
  // Cut on the same two-pixel lattice as the ground. The top sod, sandy
  // ledge, clay bank, reflection and shallow surf all follow its silhouette.
  for (const [start, end, shade] of [[west,tip,false], [tip,east,true]] as const) {
    for (let x = start.x; x < end.x; x += 4) {
      const y = start.y + (end.y - start.y) * (x - start.x) / (end.x - start.x);
      const n = Math.floor(x / 4), chip = (n * 13 ^ n >>> 2) % 6;
      const ledge = 6 + 2 * Math.floor(chip / 2), depth = 14 + (chip % 3) * 2;
      const band = (color: string, offset: number, thickness: number) => {
        ctx.fillStyle = color; ctx.fillRect(x, y + offset, 4, thickness + 1);
      };
      band('#70a8a6', depth, 10); band('#8cb9ad', depth, 5);
      if (n % 13 < 6) band('#c4d8bc', depth + 2, 2);
      band(shade ? '#6c7061' : '#8b8065', 0, depth);
      band(shade ? '#96916b' : '#b6a476', 0, ledge);
      band(shade ? '#53654e' : '#607348', 0, 3 + chip % 2);
      if (n % 9 < 3) band(shade ? '#757865' : '#a4936e', ledge + 2, 2);
    }
  }
  if (width === 32 * 32 && height === 22 * 32) {
    const westRoad = projectVillagePoint(0, 264, height);
    const northRoad = projectVillagePoint(390, 0, height);
    paintLanding(ctx, westRoad.x, westRoad.y, -1);
    paintLanding(ctx, northRoad.x, northRoad.y, 1);
  }
}

// Rasterize once per source, then reuse the same diamond at every camera position.
export function paintVillagePlane(ctx: CanvasRenderingContext2D, image: CanvasImageSource,
  width: number, height: number, isMap: boolean, rasterScale: number) {
  const headroom = isMap ? VILLAGE_HEADROOM : 0;
  ctx.save();
  ctx.scale(rasterScale, rasterScale);
  if (isMap) paintVillageCoast(ctx, width, height);
  ctx.imageSmoothingEnabled = false;
  ctx.transform(1, 0.5, -1, 0.5, height, headroom);
  ctx.drawImage(image, 0, 0, width, height);
  ctx.restore();
}
