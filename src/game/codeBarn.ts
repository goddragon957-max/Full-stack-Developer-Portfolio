/** Hand-authored barn geometry; half-unit details land on a 128px world grid. */
export const CODE_BARN_ASSET = 'procedural:barn-v1';
export const CODE_BARN_SIZE = 128;
export type BarnRect = readonly [x: number, y: number, width: number, height: number, color: number, alpha: number];

const ink = 0x392d25;
const cream = 0xdac49a;
const woodLight = 0xefd9ad;
const timber = 0x927047;
const wall = [0x9e4937, 0xb6563d, 0x8b4030, 0xa94e37];
const roof = [0xb55339, 0xc36543, 0xad4e35, 0xbb5a3c];

function buildBarnRects(): BarnRect[] {
  const parts: BarnRect[] = [];
  const r = (x: number, y: number, w: number, h: number, color: number, alpha = 1) => parts.push([x,y,w,h,color,alpha]);
  const line = (x0: number, y0: number, x1: number, y1: number, color: number) => {
    const steps = Math.max(Math.abs(x1-x0),Math.abs(y1-y0))*2;
    for (let i=0;i<=steps;i++) r(Math.round((x0+(x1-x0)*i/steps)*2)/2,Math.round((y0+(y1-y0)*i/steps)*2)/2,.5,1,color);
  };
  // Contact shadow stays inside the existing four-tile footprint.
  r(9,59,47,3,ink,.18); r(13,62,42,1,ink,.12); r(54,57,7,3,ink,.12);
  // A small ridge ventilator establishes the elevated RPG camera view.
  r(28,5,9,9,ink); r(29,6,7,7,cream); r(30,8,5,4,0x473c30);
  r(31,8,1,4,timber); r(33,8,1,4,timber); r(27,5,11,1,0x71392c);
  r(29,4,7,1,0xa94d35); r(31,3,3,1,ink);
  // Recessed side wall, plank face and heavy corner posts.
  r(10,32,49,28,ink); r(12,34,42,25,wall[0]); r(54,35,4,23,0x713d30);
  for (let x=12;x<54;x+=3) {
    r(x,35,2,23,wall[((x-12)/3)%wall.length]);
    r(x+2,36,1,22,0x773d2d);
    r(x,49+((x*7)%5),1,1,0xc16c4b);
    r(x+.5,37,0.5,19,0xc6784c);
    r(x+1,40+(x%6),.5,2,0x743e2c);
    r(x+.5,53+(x%3),1,.5,0x713b2a);
  }
  r(11,35,2,24,cream); r(53,35,2,24,timber);
  r(11,35,1,23,woodLight); r(14,57,38,2,timber);
  // Stone foundation; door threshold shares the same ground line.
  r(10,59,47,2,0x504b3b); r(12,59,42,1,0x8b8366);
  for (let x=15;x<53;x+=7) r(x,59,1,2,0x625b45);
  // Roof is scan-converted into whole-pixel strips, avoiding antialiased slopes.
  for (let y=12;y<=33;y++) {
    const inset = Math.floor((33-y)*.52);
    const left = 5+inset, right = 59-inset;
    r(left-1,y,right-left+3,1,ink);
    r(left,y,right-left+1,1,roof[0]);
    const course = Math.floor((y-12)/4);
    for (let x=left;x<=right;x++) {
      const shingle = Math.floor((x+course%2*3)/6);
      const color = (y-12)%4===3 ? 0x813d2b : roof[(shingle+course)%roof.length];
      r(x,y,1,1,color);
    }
  }
  for (let y=12;y<32;y+=4) {
    const course = (y-12)/4;
    for (let x=7+(course%2)*3;x<58;x+=6) {
      const inset = Math.floor((33-y)*.52);
      if(x<6+inset || x+5>58-inset) continue;
      r(x,y+.5,4,.5,0xd18451);
      r(x+.5,y+1,2,.5,0xca7447);
      r(x+4.5,y+1,.5,2.5,0x753b29);
      r(x+1,y+3,3,.5,0x69382a);
      r(x+2,y+2.5,1,.5,0xe09559);
    }
  }
  r(16,11,33,1,ink); r(17,12,30,1,0xcf885b);
  r(4,34,57,2,ink); r(6,34,53,1,cream); r(9,36,48,1,0x643929);
  // Paired narrow windows flank a centered, clearly reachable double door.
  for (const x of [14,47]) {
    r(x,39,6,9,timber); r(x,39,5,8,cream); r(x+1,40,3,6,0x314c45);
    r(x+1,40,2,2,0x82978a); r(x+2,40,1,6,timber); r(x+1,43,3,1,timber);
    r(x-1,47,7,1,ink); r(x,47,6,1,woodLight);
  }
  r(20,37,26,23,ink); r(21,38,24,22,cream);
  r(22,39,22,20,0x482c22);
  for (const x of [23,34]) {
    r(x,40,9,18,0x95482f);
    for (let column=0;column<9;column+=3) {
      r(x+column,40,.5,18,0xc16e43);
      r(x+column+1.5,41,.5,16,0x703c29);
    }
    r(x,40,9,1,woodLight); r(x,57,9,1,timber);
    line(x+1,42,x+7,55,cream); line(x+7,42,x+1,55,cream);
    r(x,45,1,.5,ink); r(x,53,1,.5,ink);
  }
  r(32,40,1,18,cream); r(33,40,1,18,ink);
  r(30,48,1,2,0xd2aa62); r(35,48,1,2,0xd2aa62);
  r(22,60,23,1,0xb9a782); r(20,61,25,1,0x87775b); r(21,62,24,1,0x645b46);
  // Compact hay bale, tied twice, grounded beside the wall.
  r(55,54,7,7,ink); r(55,53,6,1,0x90733b); r(56,54,6,6,0xc09b4c);
  r(56,54,5,1,0xdbc174); r(56,56,5,1,0xd3ad56); r(56,59,5,1,0x92743a);
  r(57,55,1,5,0x795b30); r(60,54,1,6,0x795b30);
  for(let y=55;y<59;y++) r(58,y,1.5,.5,0xe0bc61);
  return parts;
}

export const CODE_BARN_RECTS: readonly BarnRect[] = buildBarnRects();

type BarnGraphics = { fillStyle(color: number, alpha: number): unknown; fillRect(x: number,y: number,w: number,h: number): unknown };

export function drawCodeBarn(graphics: BarnGraphics) {
  for (const [x,y,w,h,color,alpha] of CODE_BARN_RECTS) {
    graphics.fillStyle(color,alpha);
    graphics.fillRect(x*2,y*2,w*2,h*2);
  }
}
