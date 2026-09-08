import type { PhaserSpriteSnapshot, PhaserWorldSnapshot } from '../phaser/bridge';
import { NPC_PATROL_TICK_MS } from '../npcMotion';
export const CODE_VILLAGE_PREFIX = 'code-village:';
export const isCodeVillageAsset=(asset:string)=>asset.startsWith(CODE_VILLAGE_PREFIX);
export type ActorPose = { facing?:string; frame?:number; moving?:boolean; action?:string };
export const codeActorAsset=(kind:string,facing:string,frame:number|'idle',action?:string)=>
  `${CODE_VILLAGE_PREFIX}actor:${kind}:${facing}:${frame}${action?`:${action}`:''}`;
export const codeActorFrames=(kind:string,facing:string)=>Array.from({length:16},(_,i)=>codeActorAsset(kind,facing,i/4));

const entityKinds:Record<string,string>={
  farmhouse:'farmhouse',workshop:'shop',barn:'barn',hanaCottage:'hana-cottage',junCottage:'jun-cottage',market:'market-stall',
  mailbox:'mailbox',communityBoard:'board',oldBell:'old-bell',shippingBox:'shipping-box',travelPost:'travel-sign',
};
const actorKinds:Record<string,string>={villageKeeper:'lumi',farmerHana:'hana',rancherJun:'jun',forestGuide:'sera',mineKeeper:'doyun'};

export function codeAssetFromSource(source:string,id='',pose:ActorPose={}):string {
  if(isCodeVillageAsset(source))return source;
  const entityId=id.replace(/^entity-/,'');
  const base=source.split('/').pop()?.replace(/\.png$/,'') ?? '';
  const direction=pose.facing ?? source.match(/(?:\/)(up|down|left|right)-\d/)?.[1] ?? 'down';
  const frame=pose.frame ?? Number(base.match(/-(\d)$/)?.[1]??0);
  const actor=actorKinds[entityId] ?? source.match(/\/npcs\/([^/]+)\//)?.[1];
  if(entityId==='player'||source.includes('/player/')) {
    const action=pose.action ?? source.match(/\/actions\/(.*)-\d\.png$/)?.[1];
    return codeActorAsset('player',direction,action?frame:pose.moving?frame%4:'idle',action);
  }
  if(actor)return codeActorAsset(actor,direction,pose.moving?frame%4:'idle');
  if(source==='procedural:barn-v1')return `${CODE_VILLAGE_PREFIX}building:barn`;
  if(source.includes('/buildings/'))return `${CODE_VILLAGE_PREFIX}building:${base}`;
  if(source.includes('/maps/farm-village-'))return `${CODE_VILLAGE_PREFIX}map:${base.replace('farm-village-','')}`;
  if(base.endsWith('-interior'))return `${CODE_VILLAGE_PREFIX}room:${base.replace('-interior','')}`;
  if(source.includes('/tiles/soil/'))return `${CODE_VILLAGE_PREFIX}soil:${base}`;
  const crop=source.match(/\/crops\/([^/]+)\/([^/]+)\.png$/);
  if(crop)return `${CODE_VILLAGE_PREFIX}crop:${crop[1]}:${crop[2]}`;
  const animal=source.match(/\/animals\/([^/]+)\/([^/]+)\.png$/);
  if(animal)return `${CODE_VILLAGE_PREFIX}animal:${animal[1]}:${animal[2]}:${frame}`;
  if(source.includes('/effects/'))return `${CODE_VILLAGE_PREFIX}effect:${base}`;
  if(source.includes('/ranch-fences-v1/'))return `${CODE_VILLAGE_PREFIX}prop:${base}`;
  if(entityKinds[entityId])return `${CODE_VILLAGE_PREFIX}${['farmhouse','workshop','barn','hanaCottage','junCottage','market'].includes(entityId)?'building':'prop'}:${entityKinds[entityId]}`;
  if(base==='wildflowers')return `${CODE_VILLAGE_PREFIX}prop:flowers`;
  if(base.includes('quest-board'))return `${CODE_VILLAGE_PREFIX}prop:board`;
  if(['shipping-box','mailbox','old-bell','travel-sign','fence-horizontal','fence-vertical','ranch-gate'].includes(base))return `${CODE_VILLAGE_PREFIX}prop:${base}`;
  if(source.includes('/items/')||source.includes('/economy/')||source.includes('/tools/'))return `${CODE_VILLAGE_PREFIX}item:${base}`;
  if(source.includes('/story-v1/'))return `${CODE_VILLAGE_PREFIX}prop:${base.includes('bell')?'old-bell':'board'}`;
  if(source.includes('/festivals/'))return `${CODE_VILLAGE_PREFIX}prop:board`;
  throw new Error(`Unmapped code-village world asset: ${source} (${id})`);
}

export function projectCodeVillageSnapshot(snapshot:PhaserWorldSnapshot,poses:Record<string,ActorPose>):PhaserWorldSnapshot {
  const project=(sprite:PhaserSpriteSnapshot|undefined):PhaserSpriteSnapshot|undefined=>{
    if(!sprite)return undefined;
    const pose=poses[sprite.id]??{};
    const asset=codeAssetFromSource(sprite.asset,sprite.id,pose);
    const result:PhaserSpriteSnapshot={...sprite,asset};
    if(asset.startsWith(`${CODE_VILLAGE_PREFIX}actor:`)) {
      const [, ,kind,facing]=asset.split(':');
      result.frames=pose.moving&&!pose.action?codeActorFrames(kind,facing):undefined;
      result.idleAsset=pose.action?undefined:codeActorAsset(kind,facing,'idle');
      if(sprite.id!=='player')result.moveDurationMs=NPC_PATROL_TICK_MS;
    } else if(asset.startsWith(`${CODE_VILLAGE_PREFIX}crop:`)) {
      result.height=48;result.y=sprite.y+sprite.height-48;
    } else if(asset===`${CODE_VILLAGE_PREFIX}building:shop`) {
      result.height=102;result.y=Math.round(sprite.y+sprite.height-102);
    } else if(asset.startsWith(`${CODE_VILLAGE_PREFIX}prop:fence-`)||asset===`${CODE_VILLAGE_PREFIX}prop:ranch-gate`) {
      result.x=sprite.x+(sprite.width-32)/2;result.y=sprite.y+(sprite.height-32)/2;
      result.width=32;result.height=32;
    }
    return result;
  };
  return {...snapshot,codeVillage:true,mapAsset:`${CODE_VILLAGE_PREFIX}map:${snapshot.environment.season.id}`,
    player:project(snapshot.player)!,entities:snapshot.entities.map(s=>project(s)!),
    fences:snapshot.fences.map(s=>project(s)!),effects:snapshot.effects.map(s=>project(s)!),
    plots:snapshot.plots.map(p=>({...p,ground:project(p.ground)!,crop:project(p.crop)})),
    animals:snapshot.animals.map(a=>({...a,body:project(a.body)!,product:project(a.product),mood:project(a.mood)}))};
}
