type Facing = 'up' | 'down' | 'left' | 'right';
type PlayerPosition = { x: number; y: number; facing: Facing };
type InteractionBounds = { x: number; y: number; w: number; h: number; range: number };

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

export function getNearestEntity<T extends InteractionBounds>(player: PlayerPosition, entities: readonly T[]): T | undefined {
  return entities
    .map(entity => ({ entity, distance: distanceToEntity(player, entity) }))
    .filter(({ entity, distance }) => distance <= entity.range)
    // Large buildings must not hide a smaller prop the player is facing.
    // Range is still enforced above; distance breaks ties within each direction.
    .sort((a, b) => facingPriority(player, a.entity) - facingPriority(player, b.entity) || a.distance - b.distance)[0]?.entity;
}
