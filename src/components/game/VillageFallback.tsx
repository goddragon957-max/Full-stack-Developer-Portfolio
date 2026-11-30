import { useEffect, useMemo, useRef, type CSSProperties } from 'react';
import type { PhaserSpriteSnapshot, PhaserWorldSnapshot } from '../../game/phaser/bridge';
import { getVillageProjectionSize, paintVillagePlane, projectVillageSnapshot } from '../../game/isometricVillage';
import { getVillageImageUrl } from '../../game/codeVillage/registry';
import { CODE_BARN_ASSET } from '../../game/codeBarn';
import { CodeBarnSprite } from './CodeBarnSprite';
import { CANOPY_FADE_MS, getTreeCanopyAlpha } from '../../game/treeCanopy';

function spriteImage(sprite: PhaserSpriteSnapshot) {
  const plane = sprite.groundPlane;
  const style: CSSProperties = {
    '--sprite-x': `${sprite.x}px`, '--sprite-y': `${sprite.y}px`,
    '--sprite-width': `${plane?.width ?? sprite.width}px`, '--sprite-height': `${plane?.height ?? sprite.height}px`,
    '--sprite-depth': Math.round(sprite.depth * 100), '--sprite-opacity': sprite.alpha,
    '--canopy-fade-time': sprite.canopyFade ? `${CANOPY_FADE_MS}ms` : undefined,
    '--sprite-transform': plane ? `matrix(1,.5,-1,.5,${plane.height},0)` : undefined,
  } as CSSProperties;
  if (sprite.asset === CODE_BARN_ASSET) {
    return <div key={sprite.id} className="iso-village-sprite" style={style}><CodeBarnSprite /></div>;
  }
  return <img key={sprite.id} className="iso-village-sprite" style={style} alt="" draggable={false}
    data-tree-canopy={sprite.canopyFade ? sprite.id : undefined}
    data-entity-id={sprite.id.startsWith('entity-') ? sprite.id.slice(7) : undefined}
    data-player-sprite={sprite.id === 'player' ? sprite.asset : undefined}
    src={getVillageImageUrl(sprite.asset)} />;
}

function IslandGround({asset, width, height}: {asset: string; width: number; height: number}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const size = getVillageProjectionSize(width, height);
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    const image = new Image();
    image.onload = () => paintVillagePlane(ctx, image, width, height, true, 0.5);
    image.src = getVillageImageUrl(asset);
    return () => { image.onload = null; };
  }, [asset, width, height]);
  return <canvas ref={ref} className="iso-village-sprite" aria-hidden="true"
    width={Math.ceil(size.width / 2)} height={Math.ceil(size.height / 2)}
    style={{'--sprite-width': `${size.width}px`, '--sprite-height': `${size.height}px`} as CSSProperties} />;
}

export function VillageFallback({snapshot, camera}: {snapshot: PhaserWorldSnapshot; camera: CSSProperties}) {
  const world = useMemo(() => projectVillageSnapshot(snapshot), [snapshot]);
  return <div className="tile-world village-fallback" style={{
    '--village-width': `${world.worldWidth}px`, '--village-height': `${world.worldHeight}px`,
    '--world-scale': camera['--world-scale' as keyof CSSProperties],
    '--camera-left': camera['--camera-left' as keyof CSSProperties], '--camera-top': camera['--camera-top' as keyof CSSProperties],
  } as CSSProperties}
    data-world-region={snapshot.region} data-map-renderer={snapshot.isometric ? 'isometric' : 'orthographic'} aria-label="모스벨 농장 마을">
    {snapshot.isometric
      ? <IslandGround asset={snapshot.mapAsset} width={snapshot.worldWidth} height={snapshot.worldHeight} />
      : <img className="world-map-image" src={snapshot.mapAsset} alt="" draggable={false} />}
    {world.entities.map(sprite => spriteImage(sprite.canopyFade
      ? { ...sprite, alpha: getTreeCanopyAlpha(sprite, world.player) } : sprite))}
    {world.plots.map(({ground}) => spriteImage(ground))}
    {world.plots.map(({crop}) => crop && spriteImage(crop))}
    {world.fences.map(spriteImage)}
    {world.animals.map(({body, product, mood}) => [body, product, mood].map(s => s && spriteImage(s)))}
    {world.effects.map(spriteImage)}
    {spriteImage(world.player)}
    {world.hints.map(hint => {
      const polygon = hint.corners?.map(p => `${p.x - hint.x}px ${p.y - hint.y}px`).join(', ');
      return <div key={hint.id} data-world-hint={hint.id} className="iso-village-hint"
        style={{'--sprite-x':`${hint.x}px`, '--sprite-y':`${hint.y}px`, '--sprite-width':`${hint.width}px`,
          '--sprite-height':`${hint.height}px`, '--hint-shape':polygon ? `polygon(${polygon})` : undefined,
          '--hint-label-x': hint.labelAt ? `${hint.labelAt.x - hint.x}px` : undefined,
          '--hint-label-y': hint.labelAt ? `${hint.labelAt.y - hint.y}px` : undefined} as CSSProperties}>
        <i />
        {hint.label && <kbd>{hint.label}</kbd>}
      </div>;
    })}
  </div>;
}
