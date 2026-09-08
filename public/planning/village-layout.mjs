export const inRect=(x,y,rect)=>x>=rect.x&&x<rect.x+rect.w&&y>=rect.y&&y<rect.y+rect.h;

export function isWater(plan,x,y){
  let inside=false;const px=x+.5,py=y+.5,points=plan.pond;
  for(let i=0,j=points.length-1;i<points.length;j=i++){
    const [ax,ay]=points[i],[bx,by]=points[j];
    if((ay>py)!==(by>py)&&px<(bx-ax)*(py-ay)/(by-ay)+ax)inside=!inside;
  }
  return inside;
}

export function createWalkable(plan){
  const ground=[plan.plaza,...plan.roads,...plan.yards],cells=new Set();
  for(let y=0;y<plan.height;y++)for(let x=0;x<plan.width;x++){
    if(ground.some(rect=>inRect(x,y,rect))&&!plan.buildings.some(rect=>inRect(x,y,rect))&&!isWater(plan,x,y))cells.add(`${x},${y}`);
  }
  return cells;
}

export function findRoute(plan,start,end){
  const cells=createWalkable(plan),key=point=>point.join(','),startKey=key(start),endKey=key(end);
  if(!cells.has(startKey)||!cells.has(endKey))return [];
  const queue=[start],parents=new Map([[startKey,null]]);
  for(let cursor=0;cursor<queue.length;cursor++){
    const point=queue[cursor],current=key(point);
    if(current===endKey){const path=[];for(let at=endKey;at!==null;at=parents.get(at))path.unshift(at.split(',').map(Number));return path;}
    for(const [dx,dy] of [[1,0],[0,1],[-1,0],[0,-1]]){
      const next=[point[0]+dx,point[1]+dy],nextKey=key(next);
      if(cells.has(nextKey)&&!parents.has(nextKey)){parents.set(nextKey,current);queue.push(next);}
    }
  }
  return [];
}
