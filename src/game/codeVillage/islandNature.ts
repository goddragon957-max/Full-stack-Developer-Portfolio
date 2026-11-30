import { Painter, type PixelArt } from './art';
import type { Season } from '../seasonSystem';

type Point = readonly [number, number];
type Foliage = readonly [shadow: number, deep: number, body: number, leaf: number, glint: number];
const LEAVES: Record<Season, Foliage> = {
  spring: [0x344a41, 0x456645, 0x648548, 0x93a753, 0xc0ca72],
  summer: [0x2b493e, 0x386346, 0x52834d, 0x82a653, 0xb4ca72],
  autumn: [0x684936, 0x8b5538, 0xb8723f, 0xd99c57, 0xf3c87b],
  winter: [0x54676b, 0x71827e, 0xa2b3a7, 0xcad6c6, 0xe7ede0],
};
const BARK = 0x553f37, BARK_MID = 0x886043, BARK_LIGHT = 0xb08457;
const FIR: Foliage = [0x2e4845, 0x396352, 0x4d8060, 0x72a16b, 0x9aba7d];

function foliageClump(p: Painter, x: number, y: number, w: number, h: number, colors: Foliage, flip: boolean) {
  // Alternating leaf tips and undercuts give each branch a scalloped silhouette.
  const shape = (points: readonly Point[], color: number) =>
    p.polygon(points.map(([u, v]) => [x + (flip ? 12 - u : u) * w / 12, y + v * h / 11]), color);
  shape([[0,5],[2,3],[4,3],[4,1],[7,0],[10,1],[10,2],[12,4],[11,6],[12,7],[10,9],[8,9],[7,11],[4,10],[4,9],[2,10],[1,8],[0,8]], colors[1]);
  shape([[0,5],[2,3],[5,3],[5,1],[8,0],[10,1],[10,3],[12,4],[9,6],[9,7],[7,7],[7,9],[5,8],[5,7],[3,8],[2,7],[1,7]], colors[2]);
  shape([[1,5],[3,3],[5,3],[6,1],[8,1],[9,2],[8,4],[5,4],[4,6],[2,6]], colors[3]);
  p.rect(x + w * (flip ? .48 : .25), y + h * .3, Math.max(2,w / 5), 1, colors[4]);
  p.rect(x + w * .56, y + h * .57, 2, 1, colors[3]);
}

function branch(p: Painter, x: number, y: number, endX: number, endY: number, width: number) {
  p.line(x, y, endX, endY, BARK, width);
  p.line(x, y - 1, endX, endY, BARK_MID, Math.max(1, width - 1));
}

function oak(season: Season, variant: number, orchard = false) {
  const blossom: Foliage = [0x75584f,0x9e746b,0xc48e88,0xe5b9a5,0xf8dbc1];
  const p = new Painter(40,48), c = orchard && season==='spring'?blossom:LEAVES[season], lean = variant % 3 - 1;
  p.ellipse(23,44,14,3,0x364f3c,.23);
  p.polygon([[17,29],[23,28],[23,38],[25,42],[30,45],[25,45],[21,43],[18,46],[13,46],[17,42]], BARK);
  p.polygon([[18,28],[22,29],[21,39],[23,42],[20,41],[17,44],[19,38]], BARK_MID);
  p.line(19,32,19,39,BARK_LIGHT);
  branch(p,19,33,8+lean,23,3); branch(p,20,35,31,23,3);
  const crown: Point[] = [[2,21],[3,17],[6,16],[5,13],[8,10],[11,10],[13,5],[16,4],[19,4],[21,1],[24,2],[27,2],[29,5],[32,6],[32,9],[35,10],[35,13],[38,16],[37,19],[39,22],[38,25],[35,27],[35,29],[32,31],[29,31],[28,34],[24,34],[22,36],[19,34],[16,35],[14,33],[10,33],[8,30],[6,30],[6,27],[3,26]];
  p.polygon(crown.map(([x,y])=>[x+lean,y]),c[0]);
  const clusters = [[3,13,16,14],[9,6,15,15],[21,5,14,14],[24,13,14,15],[15,19,15,15],[5,20,12,11],[14,2,15,14],[10,12,16,15]];
  clusters.forEach(([x,y,w,h],i)=>foliageClump(p,x+lean,y+(i===6?variant%2:0),w,h,c,i%3===1));
  if (orchard && season==='spring') {
    for (const [x,y] of [[5,20],[9,13],[12,16],[15,5],[22,7],[26,9],[31,11],[29,18],[24,21],[12,23],[17,26],[29,26],[31,23]]) {
      p.rect(x+lean,y,3,1,c[4]);p.rect(x+lean+1,y-1,1,3,c[4]);p.rect(x+lean+1,y,1,1,0xd4a473);
    }
  } else if(orchard && season!=='winter') {
    for(const [x,y] of [[8,21],[12,14],[22,10],[19,25],[28,19],[30,26]]) {
      p.rect(x+lean,y,2,3,0x9b5848);p.rect(x+lean-1,y,2,2,season==='autumn'?0xd88c58:0xba7055);p.rect(x+lean-1,y,1,1,0xf0bf87);
    }
  } else if (season === 'winter') {
    branch(p,21,35,26,29,2); branch(p,18,32,11,29,1);
    p.rect(13,43,5,1,0xd9e3d2);
  }
  return p.finish();
}

function birch(season: Season, variant: number) {
  const p = new Painter(32,48), c=LEAVES[season], lean=variant%3-1;
  p.ellipse(17,45,11,2,0x364f3c,.22);
  branch(p,15,35,7,23,2); branch(p,15,32,24,19,2);
  p.polygon([[14,23],[18,21],[17,34],[18,42],[20,45],[15,45],[13,46],[14,41]],0x67574a);
  p.polygon([[14,23],[17,23],[16,35],[17,43],[14,44],[15,36]],0xd1c99d);
  p.rect(14,31,3,1,0x726959);p.rect(16,35,2,1,0x726959);p.rect(14,38,2,1,0x726959);
  const clusters=[[6,16,11,13],[15,12,12,14],[20,19,11,13],[4,21,13,13],[10,19,13,14],[8,8,12,15],[17,5,10,12],[11,1,12,14],[11,11,14,14]];
  clusters.forEach(([x,y,w,h],i)=>foliageClump(p,x+lean,y,w,h,c,i%2===0));
  p.rect(5+lean,28,1,6,c[1]);p.rect(7+lean,31,1,5,c[2]);p.rect(24+lean,28,1,5,c[2]);p.rect(3+lean,27,1,3,c[3]);
  return p.finish();
}

function pine(season: Season, variant: number) {
  const p=new Painter(36,50), c=FIR;
  p.ellipse(20,47,13,2,0x364f3c,.24);
  p.polygon([[15,31],[20,31],[20,45],[23,47],[17,47],[13,48],[16,44]],BARK);
  p.rect(16,37,2,8,BARK_MID);
  for (const [top,bottom,radius] of [[18,40,16],[12,33,13],[6,25,10],[1,17,7]]) {
    const x=17+(top<10?variant%3-1:0), dy=bottom-top;
    p.polygon([[x,top],[x+3,top+6],[x+radius-2,bottom-7],[x+radius-3,bottom-6],[x+radius,bottom-2],[x+radius-5,bottom-3],[x+radius-5,bottom],[x+4,bottom-1],[x+1,bottom+1],[x-3,bottom-1],[x-7,bottom],[x-7,bottom-2],[x-radius,bottom-2],[x-radius+3,bottom-7]],c[0]);
    p.polygon([[x,top],[x+2,top+6],[x+radius-4,bottom-6],[x+radius-2,bottom-4],[x+6,bottom-5],[x+4,bottom-2],[x+1,bottom-4],[x-3,bottom-2],[x-5,bottom-4],[x-radius+2,bottom-4],[x-radius+6,bottom-9]],c[2]);
    p.polygon([[x,top+1],[x+1,top+6],[x-2,top+dy*.64],[x-1,bottom-5],[x-5,bottom-7],[x-radius+4,bottom-5],[x-5,top+dy*.55]],season==='winter'?0xd3ded0:c[3]);
    p.line(x-4,bottom-7,x-1,bottom-10,season==='winter'?0xf0efdc:c[4]);p.rect(x+3,bottom-5,3,1,c[3]);
  }
  return p.finish();
}

function shrub(season: Season, variant: number) {
  const p=new Painter(24,17), c=LEAVES[season];
  p.ellipse(13,14,10,2,0x384c3d,.23);
  foliageClump(p,1,5,11,10,c,false);foliageClump(p,10,4,13,11,c,true);foliageClump(p,5,1,13,13,c,false);
  if(season==='spring'||season==='summer') {
    const flower=season==='spring'?0xf2dbb1:0xc96d57;
    for(const [x,y] of [[4,10],[9,6],[12,8],[17,5],[20,10]]){p.rect(x+variant%2,y,2,2,flower);p.rect(x+variant%2,y,1,1,0xf3dea3);}
  }
  return p.finish();
}

function rock(season: Season, variant: number) {
  const p=new Painter(21,14), snow=season==='winter';
  p.ellipse(11,11,9,2,0x374e40,.23);
  p.polygon([[1,9],[3,5],[7,3],[13,2],[17,4],[19,8],[18,11],[14,12],[6,12],[2,11]],0x566158);
  p.polygon([[2,9],[4,6],[8,3],[13,3],[15,5],[12,7],[8,7],[6,10],[3,10]],snow?0xdce3d2:0xa9ab89);
  p.polygon([[8,8],[13,7],[15,5],[18,7],[17,10],[13,11],[6,11]],0x839080);
  p.rect(7,5,5,1,snow?0xeef0df:0xc5c5a1);p.rect(16,8,2,1,0x9ba18c);
  if(variant%2===0 && !snow){p.rect(4,8,4,1,0x7b935b);p.rect(6,7,2,1,0x9fa96c);}
  return p.finish();
}

function reeds(season: Season, variant: number) {
  const p=new Painter(17,18), dry=season==='winter'||season==='autumn';
  const stalk=dry?0x9a824f:0x5b7b52, light=dry?0xd5bf81:0xa2af6b;
  p.ellipse(9,15,7,2,0x497c70,.38);
  for(const [x,y,dx,h] of [[4,14,-3,5],[7,15,-3,11],[9,15,1,13],[10,16,4,9],[11,15,3,5],[6,16,-1,6]]) {
    const tipY=y-h;
    p.line(x,y,x+dx,tipY,stalk);
    if(h>7){
      p.rect(x+dx,tipY-1,2,4,0x765740);p.rect(x+dx,tipY-1,1,2,season==='winter'?0xdbd9b9:0xba8a58);
    }else{
      p.line(x,y-2,x+dx,tipY,light);
    }
  }
  p.line(7,15,variant%2?3:2,10,stalk);p.line(8,16,12,10,light);
  return p.finish();
}

function herbs(season: Season, variant: number) {
  const p=new Painter(22,15);
  p.ellipse(11,12,10,2,0x615942,.28);
  const winter=season==='winter', dark=winter?0x8e8a68:0x567651, leaf=winter?0xb5b199:0x91a665;
  const petals=season==='autumn'?0xca925d:variant%2===0?0xb995aa:0xf3dfb0;
  const tips=season==='autumn'?0xe0b77b:variant%2===0?0xe3c6c3:0xf5eace;
  for(const [x,y,h,lean] of [[3,10,5,-1],[6,11,7,0],[10,10,8,-1],[14,10,6,1],[18,10,6,1],[4,12,6,1],[9,12,4,-1],[13,13,8,1],[17,12,4,-1]]){
    const endY=y-h+(winter?3:0),tip=x+lean;
    p.line(x,y,tip,endY,dark);
    p.rect(x-2,y-2,2,1,leaf);p.rect(x+1,y-3,2,1,leaf);
    if(winter){p.rect(x,y-2,2,1,0xe4e9d4);continue;}
    if(season==='summer'&&h<6)continue;
    p.rect(tip-1,endY+1,2,2,petals);p.rect(tip,endY-1,2,2,tips);
    if(h>6&&variant%2===0)p.rect(tip,endY-2,1,1,tips);
  }
  return p.finish();
}

export function createIslandNature(kind: string, season: string, variant: number): PixelArt {
  const current = Object.prototype.hasOwnProperty.call(LEAVES,season) ? season as Season : 'spring';
  switch(kind){
    case 'orchard': return oak(current,variant,true);
    case 'birch': return birch(current,variant);
    case 'pine': return pine(current,variant);
    case 'bush': return shrub(current,variant);
    case 'rock': return rock(current,variant);
    case 'reeds': return reeds(current,variant);
    case 'herbs': return herbs(current,variant);
    default: return oak(current,variant);
  }
}
