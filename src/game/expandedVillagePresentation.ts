import type { PhaserWorldSnapshot } from './phaser/bridge';
import { FRONTAGE_ASSET, groundOriginalPlayer } from './farmhouseFrontage';
import { EXPANDED_VILLAGE_PLAN, EXPANDED_BELL_ASSET, EXPANDED_SCENERY } from './villageExpansion';

export function projectExpandedVillage(snapshot: PhaserWorldSnapshot, minimumZoom: number): PhaserWorldSnapshot {
  if(snapshot.region!=='farm-village')return snapshot;
  const houses=EXPANDED_VILLAGE_PLAN.buildings.filter(b=>b.asset.includes('/buildings/'));
  const player=groundOriginalPlayer(snapshot.player);
  return {...snapshot,groundedMovement:true,minimumZoom,
    player:{...player,depth:10+(player.y+player.height-(player.footInset??2))*10/32+.01},
    entities:snapshot.entities.map(sprite=>{
      if(sprite.id==='entity-oldBell')return {...sprite,asset:EXPANDED_BELL_ASSET,x:sprite.x+(sprite.width-80)/2,y:sprite.y+sprite.height-112,width:80,height:112};
      if(!houses.some(b=>sprite.id===`entity-${b.id}`))return sprite;
      const height=sprite.id==='entity-workshop'?sprite.width*.8:sprite.height;
      return {...sprite,x:sprite.x+16,y:sprite.y+sprite.height-height,height};
    }),
    effects:[...snapshot.effects,...EXPANDED_SCENERY,...houses.filter(b=>b.id!=='market'&&b.id!=='workshop').map(b=>({
      id:`entrance-${b.id}`,asset:FRONTAGE_ASSET,x:(b.door[0]+.5)*32-48,y:b.door[1]*32-12,width:96,height:54,depth:1,
    }))],
  };
}
