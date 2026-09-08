import plan from '../../public/planning/village-layout-v1.json';

// A separate origin owns the preview's saves. The existing 4193 game is never
// expanded merely because somebody appends the flag to its URL.
export const EXPANDED_VILLAGE_ORIGIN = typeof window !== 'undefined'
  && typeof window.location !== 'undefined'
  && ['127.0.0.1', 'localhost'].includes(window.location.hostname)
  && window.location.port === '4194';
export const EXPANDED_VILLAGE_ENABLED = EXPANDED_VILLAGE_ORIGIN
  && new URLSearchParams(window.location.search).get('village') === 'expanded';

export const EXPANDED_VILLAGE_PLAN = plan;
export const EXPANDED_VILLAGE_SIZE = { width: 64, height: 44 };
export const EXPANDED_VILLAGE_MAP = '/assets/village-expansion-v1/maps/farm-village-spring.png';
export const EXPANDED_BELL_ASSET = '/assets/village-expansion-v1/props/bell.png';
export const EXPANDED_VILLAGE_START = { x: 10, y: 11, facing: 'down' as const };

export function isExpandedWater(x: number, y: number) {
  let inside = false;
  const px=x+.5, py=y+.5, points=plan.pond;
  for(let i=0,j=points.length-1;i<points.length;j=i++){
    const [ax,ay]=points[i], [bx,by]=points[j];
    if((ay>py)!==(by>py)&&px<(bx-ax)*(py-ay)/(by-ay)+ax)inside=!inside;
  }
  return inside;
}

export function isExpandedTerrainBlocked(x: number,y: number) {
  return x < 2 || y < 2 || x >= 62 || y >= 42 || isExpandedWater(x,y)
    || EXPANDED_SCENERY.some(item=>item.solid&&item.cellX===x&&item.cellY===y);
}

const inRect=(x:number,y:number,r:{x:number;y:number;w:number;h:number})=>x>=r.x&&x<r.x+r.w&&y>=r.y&&y<r.y+r.h;
const clearGround=(x:number,y:number)=>!isExpandedWater(x,y)
  && ![...plan.roads,plan.plaza,...plan.buildings].some(r=>inRect(x,y,r));
const treeCells: number[][] = [
  ...Array.from({length:20},(_,i)=>[3+i*3,5]),
  ...Array.from({length:20},(_,i)=>[3+i*3,43]),
  ...[6,10,14,18,26,30,34,38].flatMap(y=>[[2,y],[61,y]]),
  [5,7],[15,7],[26,7],[5,17],[14,18],[25,19],[27,24],
  [41,11],[50,10],[58,14],[43,36],[57,37],
];
const flowers:number[][]=[[6,10],[13,10],[7,12],[13,12],[18,10],[25,10],[19,12],[25,12],[6,19],[13,19],[27,17],[27,23],[41,20],[42,16],[49,16],[50,16],[57,16]];
export const EXPANDED_SCENERY = [
  ...treeCells.filter(([x,y])=>clearGround(x,y)).map(([x,y],i)=>({
    id:`expanded-tree-${i}`,asset:`/assets/game-sprites/sprite-${i%4===0?'63':'56'}.png`,
    cellX:x,cellY:y,solid:true,x:(x+.5)*32-64,y:(y+1)*32-140,width:128,height:140,depth:10+(y+1)*10,
  })),
  ...[[13,11],[25,11],[12,19],[28,20],[40,21],[49,18],[57,18]].filter(([x,y])=>clearGround(x,y)).map(([x,y],i)=>({
    id:`expanded-lamp-${i}`,asset:'/assets/art-remaster-v1/props/lantern-post.png',
    cellX:x,cellY:y,solid:true,x:(x+.5)*32-18,y:(y+1)*32-48,width:36,height:48,depth:10+(y+1)*10,
  })),
  ...flowers.filter(([x,y])=>clearGround(x,y)).map(([x,y],i)=>({
    id:`expanded-flowers-${i}`,asset:'/assets/art-remaster-v1/props/wildflowers.png',
    cellX:x,cellY:y,solid:false,x:x*32,y:(y+1)*32-24,width:32,height:24,depth:2,
  })),
];
