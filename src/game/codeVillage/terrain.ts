import { REGION_TERRAIN_MASKS, isWorldWaterCell } from '../worldTerrain';
import { VILLAGE_BUILDING_LAYOUT } from '../villageLayout';
import type { Season } from '../seasonSystem';
import { P, Painter, type PixelArt } from './art';

export type CodeTerrainKind = 'grass'|'path'|'water'|'border'|'building';
const inside=(x:number,y:number,r:{x:number;y:number;w:number;h:number})=>x>=r.x&&y>=r.y&&x<r.x+r.w&&y<r.y+r.h;

export function codeTerrainAt(x:number,y:number):CodeTerrainKind {
  const cell=REGION_TERRAIN_MASKS['farm-village']?.[y]?.[x];
  if(cell==='~'||isWorldWaterCell('farm-village',x,y))return 'water';
  if(!cell||cell==='#')return 'border';
  if(Object.values(VILLAGE_BUILDING_LAYOUT).some(r=>inside(x,y,r)))return 'building';
  // Connected walkable lanes and a ring around the actual bell island.
  // Grass and paths remain walkable; water/blocked cells above are authoritative.
  const ring=Math.hypot(x+.5-13,y+.5-6);
  if(ring>1.1&&ring<2.8)return 'path';
  if((x>=11&&x<=13&&y<=3)||(y===8&&x<=30)||(y===7&&x<10)
    ||(x===18&&y>=8&&y<=19)||(y===13&&x>=18&&x<=30)||(y===18&&x>=5&&x<=30)
    ||(y===13&&x>=5&&x<=11)||(x===5&&y>=9&&y<=18)||(y===14&&x>=1&&x<=4))return 'path';
  for(const b of Object.values(VILLAGE_BUILDING_LAYOUT)) {
    const cx=b.x+Math.floor(b.w/2),front=b.y+b.h;
    if(x===cx&&y===front)return 'path';
  }
  return 'grass';
}

const seed=(x:number,y:number,n=0)=>((x*73856093^y*19349663^n*83492791)>>>0);

export function createVillageTerrain(season:Season='spring'):PixelArt {
  const p=new Painter(512,352);
  const grass=season==='winter'?0xc7d4c6:season==='autumn'?0x9b9956:season==='summer'?0x73914b:P.grass;
  const grassHi=season==='winter'?0xdce4d5:season==='autumn'?0xb4a564:season==='summer'?0x8aa75b:P.grassLight;
  const grassLow=season==='winter'?0xafc3b5:season==='autumn'?0x80884b:season==='summer'?0x58783c:P.grassDark;
  const path=season==='winter'?0xb4b4a0:P.path;
  p.rect(0,0,512,352,grass);
  for(let y=0;y<22;y++)for(let x=0;x<32;x++) {
    const kind=codeTerrainAt(x,y),px=x*16,py=y*16;
    if(kind==='water') {
      p.rect(px,py,16,16,P.water);
      for(const [dx,dy] of [[0,-1],[1,0],[0,1],[-1,0]]) {
        if(codeTerrainAt(x+dx,y+dy)==='water')continue;
        if(dy<0){p.rect(px,py,16,3,P.soilDark);p.rect(px,py+3,16,1,P.waterDark);}
        if(dy>0){p.rect(px,py+13,16,3,P.soil);p.rect(px,py+12,16,1,P.waterLight);}
        if(dx<0){p.rect(px,py,2,16,P.soilDark);p.rect(px+2,py+2,1,12,P.waterDark);}
        if(dx>0){p.rect(px+14,py,2,16,P.soil);p.rect(px+13,py+2,1,12,P.waterLight);}
      }
      const v=seed(x,y);
      p.rect(px+4+v%4,py+5+(v>>4)%6,4,1,P.waterLight,.65);
      if(v%4===0){p.rect(px+5,py+9,3,2,P.leaf);p.rect(px+6,py+9,2,1,P.leafLight);}
      continue;
    }
    if(kind==='border') {
      p.rect(px,py,16,16,P.leafDark);
      const v=seed(x,y);
      p.ellipse(px+7+v%3,py+6+(v>>3)%4,6,5,P.leaf);
      p.ellipse(px+4+(v>>7)%5,py+11,4,4,P.leaf);
      p.ellipse(px+5+(v>>11)%5,py+4,4,2,season==='winter'?0xc0d0b9:P.leafLight);
      for(let n=0;n<3;n++){const k=seed(x,y,n);p.rect(px+2+k%11,py+3+(k>>4)%10,2,1,P.leafLight,.8);}
      p.rect(px+9,py+14,3,1,P.woodDark);
      continue;
    }
    if(kind==='path') {
      p.rect(px,py,16,16,path);
      const neighbors=[[0,-1],[1,0],[0,1],[-1,0]];
      for(const [dx,dy] of neighbors) {
        if(['path','building'].includes(codeTerrainAt(x+dx,y+dy)))continue;
        if(dy<0){p.rect(px,py,16,1,P.pathDark);p.rect(px+seed(x,y)%5,py+1,3,1,P.pathLight);}
        if(dy>0)p.rect(px,py+15,16,1,P.pathDark);
        if(dx<0)p.rect(px,py,1,16,P.pathDark);
        if(dx>0)p.rect(px+15,py,1,16,P.pathDark);
      }
      for(let n=0;n<3;n++){const v=seed(x,y,n);p.rect(px+2+v%11,py+2+(v>>5)%11,2,1,n===0?P.pathLight:P.pathDark,.42);}
    } else {
      const v=seed(x,y);
      if(kind==='building')continue;
      // Sparse, irregular clumps leave broad quiet ground between landmarks.
      const gx=px+2+v%10,gy=py+3+(v>>4)%9;
      p.rect(gx,gy,2,1,grassLow,.58);p.rect(gx+2,gy-2,1,3,grassLow,.5);
      p.rect(gx+1,gy-1,1,1,grassHi,.65);
      if(v%9===0){p.rect(px+11,py+10,2,1,grassHi);p.rect(px+12,py+9,1,2,grassLow);}
      if(season!=='winter' && v%31===0){p.rect(gx+4,gy,1,3,P.leaf);p.rect(gx+3,gy-1,3,1,P.creamLight);p.rect(gx+4,gy-2,1,3,P.gold);}
    }
  }
  // Continuous worn doorstep mats rather than unrelated decorative crop fields.
  for(const [name,b] of Object.entries(VILLAGE_BUILDING_LAYOUT)) {
    const cx=(b.x+b.w/2)*16,y=(b.y+b.h)*16;
    if(name==='market'){p.rect(b.x*16+4,y-1,b.w*16-8,4,path);continue;}
    p.rect(cx-9,y-2,18,5,P.pathDark);p.rect(cx-8,y-2,16,3,P.pathLight);
    p.rect(cx-7,y+1,14,1,path);
  }
  return p.finish();
}

export function createSoilArt(stage:string):PixelArt {
  const p=new Painter(16,16);
  const wet=stage==='watered',tilled=stage!=='untilled';
  p.rect(0,0,16,16,wet?P.soilDark:P.soil);
  p.rect(1,0,14,1,wet?0x574637:P.soilLight);
  if(tilled)for(let y=3;y<16;y+=4){p.rect(1,y,14,1,wet?0x493d32:P.soilDark);p.rect(2,y+1,12,1,wet?0x796047:P.soilLight);}
  else {p.rect(3,5,2,1,P.soilLight);p.rect(11,9,2,1,P.soilDark);p.rect(6,12,1,1,P.soilLight);}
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
