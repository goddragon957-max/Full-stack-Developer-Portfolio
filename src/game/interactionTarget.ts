type Facing = 'up' | 'down' | 'left' | 'right';
type PlayerPosition = { x: number; y: number; facing: Facing };
export type InteractionArea = { x: number; y: number; w: number; h: number };
type InteractionBounds = InteractionArea & { id?: string; range: number; interactionArea?: InteractionArea };

function distanceToEntity(player: PlayerPosition, entity: InteractionArea) {
  const nearestX = Math.min(Math.max(player.x, entity.x), entity.x + entity.w - 1);
  const nearestY = Math.min(Math.max(player.y, entity.y), entity.y + entity.h - 1);
  return Math.hypot(player.x - nearestX, player.y - nearestY);
}

function facingPriority(player: PlayerPosition, entity: InteractionArea) {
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
      distance: distanceToEntity(player, entity.interactionArea ?? entity),
      facing: facingPriority(player, entity.interactionArea ?? entity),
    }))
    .filter(({ entity, distance }) => distance <= entity.range)
    // Large buildings must not hide a smaller prop the player is facing.
    // On the quest target's own tile there is no direction to turn toward it.
    // Everywhere else the player can turn away to interact with a neighbor.
    // Distance still breaks ties within every other priority group.
    .sort((a, b) => {
      const aPreferred = preferredId === a.entity.id && (a.distance === 0 || a.facing === 0) ? 0 : 1;
      const bPreferred = preferredId === b.entity.id && (b.distance === 0 || b.facing === 0) ? 0 : 1;
      return aPreferred - bPreferred || a.facing - b.facing || a.distance - b.distance;
    })[0]?.entity;
}
