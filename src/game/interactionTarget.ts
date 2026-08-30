type Facing = 'up' | 'down' | 'left' | 'right';
type PlayerPosition = { x: number; y: number; facing: Facing };
type InteractionBounds = { id?: string; x: number; y: number; w: number; h: number; range: number };

function distanceToEntity(player: PlayerPosition, entity: InteractionBounds) {
  const nearestX = Math.min(Math.max(player.x, entity.x), entity.x + entity.w - 1);
  const nearestY = Math.min(Math.max(player.y, entity.y), entity.y + entity.h - 1);
  return Math.hypot(player.x - nearestX, player.y - nearestY);
}

function facingPriority(player: PlayerPosition, entity: InteractionBounds) {
  const centerX = entity.x + (entity.w - 1) / 2;
  const centerY = entity.y + (entity.h - 1) / 2;
  const forwardDistance = player.facing === 'left' ? player.x - centerX
    : player.facing === 'right' ? centerX - player.x
      : player.facing === 'up' ? player.y - centerY : centerY - player.y;
  return forwardDistance >= 0 ? 0 : 1;
}

export function getNearestEntity<T extends InteractionBounds>(
  player: PlayerPosition,
  entities: readonly T[],
  preferredId: string | null = null,
): T | undefined {
  return entities
    .map(entity => ({
      entity,
      distance: distanceToEntity(player, entity),
      facing: facingPriority(player, entity),
    }))
    .filter(({ entity, distance }) => distance <= entity.range)
    // Large buildings must not hide a smaller prop the player is facing.
    // An explicit quest target wins only while it is both in range and ahead.
    // Distance still breaks ties within every other priority group.
    .sort((a, b) => {
      const aPreferred = preferredId === a.entity.id && a.facing === 0 ? 0 : 1;
      const bPreferred = preferredId === b.entity.id && b.facing === 0 ? 0 : 1;
      return aPreferred - bPreferred || a.facing - b.facing || a.distance - b.distance;
    })[0]?.entity;
}
