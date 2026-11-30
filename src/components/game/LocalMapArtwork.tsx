import type { CSSProperties } from 'react';
import { CODE_BARN_ASSET } from '../../game/codeBarn';
import { getVillageImageUrl } from '../../game/codeVillage/registry';
import type { PhaserWorldSnapshot } from '../../game/phaser/bridge';
import { CodeBarnSprite } from './CodeBarnSprite';

/** The map uses the world's overhead coordinates, independent of the play camera. */
export function LocalMapArtwork({ world }: { world: PhaserWorldSnapshot }) {
  const scenery = [
    ...world.entities,
    ...world.fences,
    ...world.plots.flatMap(plot => plot.crop ? [plot.ground, plot.crop] : [plot.ground]),
    ...world.animals.map(animal => animal.body),
    ...world.effects.filter(sprite => sprite.id.startsWith('expanded-') || sprite.id.startsWith('entrance-') || sprite.id === 'farmhouse-entrance-ground'),
  ].sort((a, b) => a.depth - b.depth);

  return <span className="local-map-artwork" aria-hidden="true"
    data-world-width={world.worldWidth} data-world-height={world.worldHeight}>
    <img className="mini-map-image" src={getVillageImageUrl(world.mapAsset)} alt="" />
    {scenery.map(sprite => {
      const style = {
        '--map-x': `${(sprite.x - sprite.width * (sprite.originX ?? 0)) / world.worldWidth * 100}%`,
        '--map-y': `${(sprite.y - sprite.height * (sprite.originY ?? 0)) / world.worldHeight * 100}%`,
        '--map-w': `${sprite.width / world.worldWidth * 100}%`,
        '--map-h': `${sprite.height / world.worldHeight * 100}%`,
        '--map-alpha': sprite.alpha,
      } as CSSProperties;
      if (sprite.asset === CODE_BARN_ASSET) return <span key={sprite.id} data-map-sprite={sprite.id} style={style}><CodeBarnSprite /></span>;
      return <img key={sprite.id} data-map-sprite={sprite.id} src={getVillageImageUrl(sprite.asset)} style={style} alt="" />;
    })}
  </span>;
}
