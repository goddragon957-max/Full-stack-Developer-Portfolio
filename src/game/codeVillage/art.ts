/** Shared code-only artwork: one art pixel becomes two world pixels. */
export type PixelRect = readonly [x:number,y:number,w:number,h:number,color:number,alpha:number];
export type PixelArt = { width:number; height:number; rects:PixelRect[] };
export const ART_SCALE = 2;
export const P = {
  ink:0x342d27, inkSoft:0x514337,
  cream:0xe4ceaa, creamLight:0xf4e3bf, creamShade:0xba9b73,
  wood:0x9f7146, woodLight:0xc39359, woodDark:0x654731,
  red:0xaf533d, redLight:0xce7050, redDark:0x793d30,
  roof:0x677453, roofLight:0x879466, roofDark:0x48553e,
  grass:0x81984f, grassLight:0x99ac61, grassDark:0x657d41,
  leaf:0x4d7140, leafLight:0x759249, leafDark:0x344f34,
  path:0xb69b68, pathLight:0xcbb37f, pathDark:0x94794f,
  soil:0x8d6545, soilLight:0xa67b51, soilDark:0x654a35,
  water:0x4e8790, waterLight:0x7aaab0, waterDark:0x346773,
  stone:0x89836b, stoneLight:0xaaa38a, stoneDark:0x615e4c,
  skin:0xdfad79, skinLight:0xf0c58f, skinShade:0xb37d53,
  hair:0x674432, blue:0x547f87, blueLight:0x7b9b9e, blueDark:0x36575e,
  plumDark:0x54425b, plum:0x806180, plumLight:0xaa8199, plumGlint:0xc99fa8,
  gold:0xd1ae54, goldLight:0xe6cd7b, white:0xf0e2c3,
} as const;

export class Painter {
  readonly rects: PixelRect[] = [];
  constructor(readonly width:number,readonly height:number) {}
  rect(x:number,y:number,w:number,h:number,color:number,alpha=1) {
    const left=Math.max(0,Math.round(x)),top=Math.max(0,Math.round(y));
    const right=Math.min(this.width,Math.round(x+w)),bottom=Math.min(this.height,Math.round(y+h));
    if(right>left && bottom>top)this.rects.push([left,top,right-left,bottom-top,color,alpha]);
  }
  line(x0:number,y0:number,x1:number,y1:number,color:number,thickness=1) {
    const steps=Math.max(Math.abs(x1-x0),Math.abs(y1-y0));
    if(!steps){this.rect(x0,y0,thickness,thickness,color);return;}
    for(let i=0;i<=steps;i++)this.rect(x0+(x1-x0)*i/steps,y0+(y1-y0)*i/steps,thickness,thickness,color);
  }
  polygon(points:readonly (readonly [number,number])[],color:number,alpha=1) {
    const top=Math.max(0,Math.floor(Math.min(...points.map(p=>p[1]))));
    const bottom=Math.min(this.height,Math.ceil(Math.max(...points.map(p=>p[1]))));
    for(let y=top;y<bottom;y++) {
      const cuts:number[]=[];
      for(let i=0;i<points.length;i++) {
        const a=points[i],b=points[(i+1)%points.length],scan=y+.5;
        if((a[1]<=scan && b[1]>scan)||(b[1]<=scan && a[1]>scan))cuts.push(a[0]+(scan-a[1])*(b[0]-a[0])/(b[1]-a[1]));
      }
      cuts.sort((a,b)=>a-b);
      for(let i=0;i+1<cuts.length;i+=2)this.rect(Math.ceil(cuts[i]),y,Math.ceil(cuts[i+1])-Math.ceil(cuts[i]),1,color,alpha);
    }
  }
  ellipse(cx:number,cy:number,rx:number,ry:number,color:number,alpha=1) {
    for(let y=Math.floor(cy-ry);y<=cy+ry;y++) {
      const half=rx*Math.sqrt(Math.max(0,1-((y-cy)/ry)**2));
      this.rect(Math.round(cx-half),y,Math.round(half*2),1,color,alpha);
    }
  }
  stamp(art:PixelArt,x:number,y:number) {
    for(const [px,py,w,h,c,a] of art.rects)this.rect(px+x,py+y,w,h,c,a);
  }
  finish():PixelArt {return {width:this.width,height:this.height,rects:this.rects};}
}

export function drawPixelArt(graphics:{fillStyle(c:number,a:number):unknown;fillRect(x:number,y:number,w:number,h:number):unknown},art:PixelArt,scale=ART_SCALE) {
  for(const [x,y,w,h,c,a] of art.rects){graphics.fillStyle(c,a);graphics.fillRect(x*scale,y*scale,w*scale,h*scale);}
}
