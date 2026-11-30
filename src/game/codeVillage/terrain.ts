import { REGION_TERRAIN_MASKS, isWorldWaterCell } from '../worldTerrain';
import { VILLAGE_BUILDING_LAYOUT } from '../villageLayout';
import { P, Painter, type PixelArt } from './art';
import { isVillagePath } from './meadowGround';

export type CodeTerrainKind = 'grass'|'path'|'water'|'border'|'building';
const inside=(x:number,y:number,r:{x:number;y:number;w:number;h:number})=>x>=r.x&&y>=r.y&&x<r.x+r.w&&y<r.y+r.h;

export function codeTerrainAt(x:number,y:number):CodeTerrainKind {
  const cell=REGION_TERRAIN_MASKS['farm-village']?.[y]?.[x];
  if(cell==='~'||isWorldWaterCell('farm-village',x,y))return 'water';
  if(!cell||cell==='#')return 'border';
  if(Object.values(VILLAGE_BUILDING_LAYOUT).some(r=>inside(x,y,r)))return 'building';
  return isVillagePath(x,y) ? 'path' : 'grass';
}

const seed=(x:number,y:number,n=0)=>((x*73856093^y*19349663^n*83492791)>>>0);

export function createSoilArt(stage: string): PixelArt {
  const p = new Painter(16, 16);
  const wet = stage === 'watered';
  const [shade, earth, loam, light] = wet
    ? [0x4c3f30, 0x624b34, 0x765c41, 0x92826a]
    : [0x715034, 0x896340, 0xa4794c, 0xba905b];

  // A few missing corner pixels let adjacent beds share a broken sod edge.
  p.rect(1, 0, 14, 16, earth);
  p.rect(0, 1, 16, 14, earth);
  if (stage === 'untilled') {
    for (const [x, y, width] of [[2,2,3], [9,1,2], [6,5,2], [12,6,3], [1,8,2], [9,10,3], [4,12,3], [13,13,2]]) {
      p.rect(x, y + 1, width, 1, shade);
      p.rect(x, y, width, 1, loam);
    }
    p.rect(3, 2, 1, 1, light);
    p.rect(10, 10, 1, 1, light);
  } else {
    for (const x of [1, 6, 11]) {
      p.rect(x, 1, 2, 14, loam);
      p.rect(x + 2, 1, 2, 14, shade);
      const gap = 3 + x % 7;
      p.rect(x, gap, 2, 1, earth);
      p.rect(x, gap + 2, 1, 3, light);
      p.rect(x + 3, gap + 5, 1, 2, earth);
    }
    if (wet) {
      p.rect(4, 5, 1, 2, light);
      p.rect(13, 10, 1, 2, light);
    }
  }
  return p.finish();
}

export function createRoomTerrain(kind:string):PixelArt {
  const p=new Painter(384,256);
  p.rect(0,0,384,256,P.inkSoft);
  p.rect(16,16,352,224,P.woodDark);
  for(let y=32;y<240;y+=8)for(let x=32;x<352;x+=24) {
    const v=seed(x,y);p.rect(x,y,24,8,v%3===0?P.wood:P.woodLight);
    p.rect(x,y,24,1,P.woodDark,.5);p.rect(x+23,y,1,8,P.woodDark,.6);
    if(v%3===0)p.rect(x+4,y+4,8,1,P.wood,.6);
  }
  p.rect(0,0,384,32,P.woodDark);p.rect(16,8,352,20,kind==='barn'?P.redDark:P.creamShade);
  for(let x=16;x<368;x+=32)p.rect(x,8,2,24,P.woodDark);
  p.rect(16,28,352,4,P.inkSoft);p.rect(0,32,32,224,P.woodDark);p.rect(352,32,32,224,P.woodDark);
  p.rect(32,240,320,16,P.woodDark);p.rect(176,224,32,32,P.pathDark);p.rect(178,225,28,14,P.creamShade);
  return p.finish();
}
