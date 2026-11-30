import { P,Painter,type PixelArt } from './art';
import { createActorArt,createAnimalArt } from './actors';
import { createBuildingArt } from './buildings';
import { createPropArt } from './props';
import { createIslandNature } from './islandNature';
import { createCropArt,createEffectArt } from './crops';
import { createRoomTerrain,createSoilArt } from './terrain';
import { createVillageSoilArt } from './soil';
import { createFurnitureArt,createItemArt } from './furniture';
import { CODE_VILLAGE_PREFIX,isCodeVillageAsset } from './source';

const artCache=new Map<string,PixelArt>();
const uriCache=new Map<string,string>();

function ambientArt(kind:string):PixelArt {
  const p=new Painter(16,16);
  if(kind==='smoke') {p.ellipse(8,11,4,3,P.white,.22);p.ellipse(6,7,4,3,P.white,.3);p.ellipse(9,3,3,2,P.white,.16);}
  else if(kind==='window-light') {p.polygon([[5,0],[11,0],[15,15],[0,15]],P.goldLight,.15);p.rect(5,0,6,4,P.goldLight,.22);}
  else if(kind==='bobber') {p.ellipse(8,11,5,1,P.waterLight,.6);p.rect(6,6,4,5,P.creamLight);p.rect(6,6,4,2,P.red);p.rect(7,3,1,3,P.inkSoft);}
  return p.finish();
}

export function getCodeVillageArt(asset:string):PixelArt {
  const cached=artCache.get(asset);if(cached)return cached;
  if(!isCodeVillageAsset(asset))throw new Error(`Not a generated asset: ${asset}`);
  const [family,kind,...rest]=asset.slice(CODE_VILLAGE_PREFIX.length).split(':');
  let art:PixelArt;
  switch(family) {
    case 'room':art=createRoomTerrain(kind);break;
    case 'building':art=createBuildingArt(kind,rest);break;
    case 'prop':art=createPropArt(kind);break;
    case 'nature':art=createIslandNature(kind, rest[0], Number(rest[1] ?? 0));break;
    case 'soil':
      art = rest.length === 3 ? createVillageSoilArt(kind, Number(rest[0]), Number(rest[1]), Number(rest[2])) : createSoilArt(kind);
      break;
    case 'crop':art=createCropArt(kind,rest[0]);break;
    case 'animal':art=createAnimalArt(kind,rest[0],Number(rest[1]??0));break;
    case 'actor':art=createActorArt(kind,rest[0] as 'up'|'down'|'left'|'right',rest[1]==='idle'?'idle':Number(rest[1]),rest[2]);break;
    case 'furniture':art=createFurnitureArt(kind,Number(rest[0]),Number(rest[1]));break;
    case 'item':art=createItemArt(kind);break;
    case 'effect': {
      const normalized=kind.replace(/-\d$/,'');
      const aliases:Record<string,string>={'harvest-sparkle':'harvest','crystal-sparkle':'sparkle','coin-burst':'sparkle'};
      art=['smoke','window-light','bobber'].includes(normalized)?ambientArt(normalized)
        :createEffectArt(aliases[normalized]??normalized,Number(kind.match(/-(\d)$/)?.[1]??rest[0]??0));
      break;
    }
    default:throw new Error(`Unknown generated family: ${family}`);
  }
  if(!art.rects.length)throw new Error(`Empty generated art: ${asset}`);
  artCache.set(asset,art);return art;
}

/** Rasterize hand-drawn sprites once for DOM use. Map PNGs already have URLs. */
export function getVillageImageUrl(asset:string):string {
  if(!isCodeVillageAsset(asset))return asset;
  const cached=uriCache.get(asset);if(cached)return cached;
  if(typeof document==='undefined')return '';
  const art=getCodeVillageArt(asset),canvas=document.createElement('canvas');
  canvas.width=art.width;canvas.height=art.height;
  const ctx=canvas.getContext('2d');if(!ctx)throw new Error('Generated artwork requires a canvas context');
  ctx.imageSmoothingEnabled=false;
  for(const [x,y,w,h,c,a] of art.rects){ctx.globalAlpha=a;ctx.fillStyle=`#${c.toString(16).padStart(6,'0')}`;ctx.fillRect(x,y,w,h);}
  const uri=canvas.toDataURL('image/png');uriCache.set(asset,uri);return uri;
}

export function codeFurnitureDataUrl(id:string,width:number,height:number):string {
  return getVillageImageUrl(`${CODE_VILLAGE_PREFIX}furniture:${id}:${Math.max(1,Math.round(width))}:${Math.max(1,Math.round(height))}`);
}
