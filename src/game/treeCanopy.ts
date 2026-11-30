import type { PhaserSpriteSnapshot } from './phaser/bridge';

export const OCCLUDED_CANOPY_ALPHA = 0.46;
export const CANOPY_FADE_MS = 140;

export function getTreeCanopyAlpha(
  tree: PhaserSpriteSnapshot,
  player: PhaserSpriteSnapshot,
  renderedPlayer: Pick<PhaserSpriteSnapshot, 'x' | 'y' | 'depth'> = player,
) {
  const opacity = tree.alpha ?? 1;
  if (!tree.canopyFade || renderedPlayer.depth >= tree.depth) return opacity;

  const bounds = tree.canopyFade.bounds;
  const radiusX = bounds.width * tree.width / 2;
  const radiusY = bounds.height * tree.height / 2;
  const centerX = tree.x + bounds.x * tree.width + radiusX;
  const centerY = tree.y + bounds.y * tree.height + radiusY;
  // Test the farmer's head and torso against the rounded crown. The empty
  // corners of both sprite frames should not make the tree blink at passers-by.
  const dx = Math.max(0, renderedPlayer.x + player.width * 0.30 - centerX,
    centerX - (renderedPlayer.x + player.width * 0.70));
  const dy = Math.max(0, renderedPlayer.y + player.height * 0.14 - centerY,
    centerY - (renderedPlayer.y + player.height * 0.82));
  const distance = Math.hypot(dx / radiusX, dy / radiusY);
  const overlap = Math.max(0, Math.min(1, (1 - distance) / 0.4));
  return opacity * (1 - overlap * (1 - OCCLUDED_CANOPY_ALPHA));
}
