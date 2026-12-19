import { useEffect, useMemo, useRef, type CSSProperties } from 'react';
import type { PhaserSpriteSnapshot, PhaserWorldSnapshot } from '../../game/phaser/bridge';
import { getVillageProjectionSize, paintVillagePlane, projectVillageSnapshot } from '../../game/isometricVillage';
import { getVillageImageUrl } from '../../game/codeVillage/registry';
import { CODE_BARN_ASSET } from '../../game/codeBarn';
import { CodeBarnSprite } from './CodeBarnSprite';
import { CANOPY_FADE_MS, getTreeCanopyAlpha } from '../../game/treeCanopy';
import { createPondPainter, POND, type PondState } from '../../game/villagePond';
import { CROWN, GRASS_H, GRASS_W, SHADOW, crownCell, foliageAtlas, grassCell } from '../../game/foliageAtlas';
import { bendFrame, createMeadow, grassFrame, windAt } from '../../game/villageWind';

function spriteImage(sprite: PhaserSpriteSnapshot & { leafRef?: (node: HTMLCanvasElement | null) => void }) {
  const plane = sprite.groundPlane;
  const style: CSSProperties = {
    '--sprite-x': `${sprite.x}px`, '--sprite-y': `${sprite.y}px`,
    '--sprite-width': `${plane?.width ?? sprite.width}px`, '--sprite-height': `${plane?.height ?? sprite.height}px`,
    '--sprite-depth': Math.round(sprite.depth * 100), '--sprite-opacity': sprite.alpha,
    '--canopy-fade-time': sprite.canopyFade ? `${CANOPY_FADE_MS}ms` : undefined,
    '--sprite-transform': plane ? `matrix(1,.5,-1,.5,${plane.height},0)` : undefined,
  } as CSSProperties;
  if (sprite.leafRef) {
    return <canvas key={sprite.id} ref={sprite.leafRef} data-tree-canopy={sprite.id}
      width={CROWN} height={CROWN} aria-hidden="true" className="iso-village-sprite" style={style} />;
  }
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

function VillagePond({ state, asset, winter }: { state: PondState; asset: string; winter: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const current = useRef(state);
  useEffect(() => { current.current = state; }, [state]);
  useEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx) return;
    const map = new Image();
    let timer: number | undefined;
    map.onload = () => {
      const paint = createPondPainter(ctx, map, winter);
      const tick = () => paint(performance.now(), current.current);
      tick();
      timer = window.setInterval(tick, 110);
    };
    map.src = asset;
    return () => {
      map.onload = null;
      window.clearInterval(timer);
    };
  }, [asset, winter]);
  return <canvas ref={canvas} className="iso-village-sprite village-pond" aria-hidden="true" width={POND.width} height={POND.height} style={{
    '--sprite-x': `${POND.x * 2}px`, '--sprite-y': `${POND.y * 2}px`, '--sprite-depth': 100,
    '--sprite-width': `${POND.width * 2}px`, '--sprite-height': `${POND.height * 2}px`,
  } as CSSProperties} />;
}

function Meadow({ world }: { world: PhaserWorldSnapshot }) {
  const ground = useRef<HTMLCanvasElement>(null);
  const leaves = useRef(new Map<string, HTMLCanvasElement>());
  const latest = useRef(world);
  useEffect(() => { latest.current = world; }, [world]);
  const season = world.environment.season.id;
  const flowers = world.meadowFlowers;

  useEffect(() => {
    const ctx = ground.current?.getContext('2d');
    if (!ctx || !flowers) return;
    const trees = latest.current.entities.filter(t => t.canopyFade);
    if (!trees.length) return;
    const plants = createMeadow(season === 'winter');
    let timer: number | undefined;
    let stopped = false;
    const source = new Image();
    const bouquet = new Image();
    source.src = trees[0].asset;
    bouquet.src = flowers;
    void Promise.all([source.decode(), bouquet.decode()]).then(() => {
      if (stopped) return;
      const atlas = foliageAtlas(season, bouquet, source);
      const draw = () => {
        if (document.hidden) return;
        const now = performance.now();
        const { environment: { weather }, player } = latest.current;
        const x = player.x + player.width / 2;
        const y = player.y + player.height - (player.footInset ?? 8);
        ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
        for (const tree of trees) {
          const cx = tree.x + tree.width / 2, cy = tree.y + tree.height;
          ctx.drawImage(atlas, SHADOW.x, SHADOW.y, SHADOW.width, SHADOW.height,
            Math.round(cx) - 41, Math.round(cy) - 20, SHADOW.width, SHADOW.height);
          const crown = leaves.current.get(tree.id)?.getContext('2d');
          const cell = crownCell(bendFrame(windAt(now, cx, cy, weather)));
          crown?.clearRect(0, 0, CROWN, CROWN);
          crown?.drawImage(atlas, cell.x, cell.y, CROWN, CROWN, 0, 0, CROWN, CROWN);
        }
        for (const plant of plants) {
          const cell = grassCell(plant.variety, grassFrame(plant, now, weather, x, y, 100 / 680));
          ctx.drawImage(atlas, cell.x, cell.y, GRASS_W, GRASS_H, plant.x - 21, plant.y - 21, GRASS_W, GRASS_H);
        }
      };
      draw();
      timer = window.setInterval(draw, 100);
    }).catch(() => {
      // Still display the original crown if the decorative bouquet is unavailable.
      if (!stopped) for (const canvas of leaves.current.values()) {
        if (source.naturalWidth) canvas.getContext('2d')?.drawImage(source, 0, 0);
      }
    });
    return () => { stopped = true; window.clearInterval(timer); };
  }, [flowers, season]);

  return <>
    <canvas ref={ground} width={world.worldWidth} height={world.worldHeight} aria-hidden="true"
      className="iso-village-sprite" style={{ '--sprite-depth': 200 } as CSSProperties} />
    {world.entities.filter(t => t.canopyFade).map(tree => spriteImage({
      ...tree, alpha: getTreeCanopyAlpha(tree, world.player),
      leafRef: node => {
        if (node) leaves.current.set(tree.id, node);
        else leaves.current.delete(tree.id);
      },
    }))}
  </>;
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
    {snapshot.pond && <VillagePond state={snapshot.pond} asset={snapshot.mapAsset} winter={snapshot.environment.season.id === 'winter'} />}
    {snapshot.meadowFlowers && <Meadow world={world} />}
    {world.entities.map(sprite => snapshot.meadowFlowers && sprite.canopyFade ? null : spriteImage(sprite.canopyFade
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
