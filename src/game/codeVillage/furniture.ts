import { P,Painter,type PixelArt } from './art';

export function createFurnitureArt(id:string,width:number,height:number):PixelArt {
  const p=new Painter(width,height),name=id.toLowerCase();
  if(name.includes('exit')){p.rect(1,1,width-2,height-2,P.creamShade);p.rect(2,2,width-4,2,P.woodDark);return p.finish();}
  p.rect(2,3,width-3,height-3,P.ink,.2);
  if(name.includes('bed')) {
    p.rect(2,2,width-4,height-5,P.woodDark);p.rect(4,4,width-8,height-10,P.cream);
    p.rect(6,5,width-12,Math.round(height*.22),P.creamLight);
    p.rect(4,Math.round(height*.3),width-8,Math.round(height*.6),P.blue);
    for(let y=Math.round(height*.35);y<height-10;y+=8)p.rect(5,y,width-10,1,P.blueLight);
    p.rect(1,height-8,width-2,5,P.wood);p.rect(1,1,4,height-2,P.wood);p.rect(width-5,1,4,height-2,P.wood);
  } else if(name.includes('hearth')||name.includes('stove')) {
    p.rect(3,0,width-6,height-2,P.stoneDark);p.rect(5,2,width-10,height-6,P.stone);
    for(let y=5;y<height-8;y+=7)p.rect(4,y,width-8,1,P.stoneDark);
    p.rect(width*.2,height*.5,width*.6,height*.4,P.ink);p.rect(width*.3,height*.7,width*.4,height*.18,P.gold);
    p.rect(width*.4,height*.62,width*.2,height*.18,P.redLight);
  } else if(name.includes('stall')) {
    p.rect(2,2,width-4,height-5,P.pathDark);
    for(let x=4;x<width-4;x+=24){p.rect(x,1,3,height-3,P.woodDark);p.rect(x+3,5,17,height-12,P.gold);}
    p.rect(2,2,width-4,3,P.woodLight);
  } else {
    const shelf=name.includes('shelf')||name.includes('seed')||name.includes('chest');
    p.rect(2,2,width-4,height-6,P.woodDark);p.rect(4,4,width-8,height-10,P.wood);
    for(let y=7;y<height-5;y+=shelf?14:8) {
      p.rect(3,y,width-6,2,P.woodLight);
      if(shelf)for(let x=6;x<width-10;x+=12){p.rect(x,y-5,7,5,(x%24===6)?P.cream:P.leaf);p.rect(x+1,y-7,5,2,P.woodDark);}
    }
    p.rect(2,height-7,4,6,P.woodDark);p.rect(width-6,height-7,4,6,P.woodDark);
    if(name.includes('table')||name.includes('desk')){p.rect(4,3,width-8,height-10,P.woodLight);p.rect(width*.2,height*.25,width*.3,height*.35,P.cream);}
  }
  return p.finish();
}

export function createItemArt(kind:string):PixelArt {
  const p=new Painter(16,16);
  if(kind.includes('egg')){p.ellipse(8,9,4,5,kind.includes('golden')?P.gold:P.cream);p.rect(6,6,2,3,P.creamLight);}
  else if(kind.includes('milk')||kind.includes('bucket')){p.rect(5,4,6,10,P.stone);p.rect(6,2,4,2,P.stoneDark);p.rect(6,6,4,5,P.cream);}
  else if(kind.includes('coin')){p.ellipse(8,8,5,5,P.gold);p.ellipse(8,8,3,3,P.goldLight);p.rect(8,5,1,6,P.wood);}
  else if(kind.includes('hoe')||kind.includes('pickaxe')||kind.includes('rod')||kind.includes('hammer')){p.line(4,13,10,3,P.woodLight,2);p.rect(7,2,7,2,P.stoneDark);p.rect(8,1,5,1,P.stoneLight);}
  else if(kind.includes('watering')){p.rect(4,5,7,7,P.blue);p.rect(2,6,2,5,P.blueDark);p.line(10,7,14,4,P.blueLight,2);}
  else if(kind.includes('seed')||kind.includes('feed')){p.rect(4,4,8,10,P.creamShade);p.rect(5,3,6,2,P.wood);p.ellipse(8,9,2,3,P.leaf);}
  else {p.ellipse(8,9,5,4,P.gold);p.rect(7,3,2,3,P.leaf);p.rect(9,3,3,1,P.leafLight);}
  return p.finish();
}
