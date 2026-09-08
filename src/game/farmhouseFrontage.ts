import type { PhaserSpriteSnapshot, PhaserWorldSnapshot } from './phaser/bridge';

export const FRONTAGE_ASSET = '/assets/farmhouse-frontage-v1/entrance.png';
export const FRONTAGE_APRON = { x: 96, y: 212, width: 96, height: 54 };

/** A presentation-only pilot: keep terrain, collision, save data and original art. */
export function groundOriginalPlayer(player: PhaserSpriteSnapshot): PhaserSpriteSnapshot {
  const idleAsset = player.asset.match(/\/player\/(up|down|left|right)-[012]\.png$/)
    ? player.asset.replace(/-[012]\.png$/, '-1.png') : undefined;
  return { ...player, y: player.y - 6, footInset: 2, walkStridePx: 12,
    frames: idleAsset ? player.frames ?? [0, 1, 2].map(frame => idleAsset.replace('-1.png', `-${frame}.png`)) : undefined,
    asset: !player.frames && idleAsset ? idleAsset : player.asset, idleAsset };
}

export function projectFarmhouseFrontage(snapshot: PhaserWorldSnapshot): PhaserWorldSnapshot {
  if (snapshot.region !== 'farm-village') return snapshot;
  return {
    ...snapshot,
    groundedMovement: true,
    entities: snapshot.entities.map(sprite => sprite.id === 'entity-farmhouse'
      ? { ...sprite, x: sprite.x + 16 } : sprite),
    effects: [...snapshot.effects, { id: 'farmhouse-entrance-ground', asset: FRONTAGE_ASSET,
      ...FRONTAGE_APRON, depth: 1 }],
    player: groundOriginalPlayer(snapshot.player),
  };
}
