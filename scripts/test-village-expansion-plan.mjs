import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {createWalkable,findRoute,isWater} from '../public/planning/village-layout.mjs';
const plan=JSON.parse(readFileSync('public/planning/village-layout-v1.json','utf8'));
assert.deepEqual([plan.width,plan.height],[64,44]);
assert.equal(plan.width*plan.height/(32*22),4);
const walkable=createWalkable(plan),home=plan.buildings.find(b=>b.id==='farmhouse').door;
const overlaps=(a,b)=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
for(const [index,b] of plan.buildings.entries()){
  assert(b.x>=0&&b.y>=0&&b.x+b.w<=plan.width&&b.y+b.h<=plan.height,`${b.id} fits the map`);
  assert(existsSync(`public${b.asset}`),`${b.id} keeps a real original asset`);
  for(const other of plan.buildings.slice(index+1))assert(!overlaps(b,other),`${b.id} overlaps ${other.id}`);
  for(let y=b.y;y<b.y+b.h;y++)for(let x=b.x;x<b.x+b.w;x++){assert(!isWater(plan,x,y),`${b.id} overlaps water`);assert(!walkable.has(`${x},${y}`),`${b.id} footprint is not a road`);}
  assert(walkable.has(b.door.join(',')),`${b.id} has a clear door approach`);
}
const targets=[...plan.buildings.map(b=>({id:b.id,point:b.door})),...plan.destinations];
for(const target of targets){const path=findRoute(plan,home,target.point);assert(path.length,`${target.id} is reachable on roads`);
  for(let i=0;i<path.length;i++){assert(walkable.has(path[i].join(',')));if(i)assert.equal(Math.abs(path[i][0]-path[i-1][0])+Math.abs(path[i][1]-path[i-1][1]),1);}
}
assert(findRoute(plan,home,[46,33]).length===0,'No path through the pond');
assert(findRoute(plan,home,[-1,22]).length===0,'No path outside the map');
assert.equal(plan.buildings.find(b=>b.id==='oldBell').surface,'flat-plaza');
assert(findRoute(plan,home,plan.buildings.find(b=>b.id==='junCottage').door).length-1<=26,'Nearby homes must not require a plaza detour');
assert(findRoute(plan,home,plan.buildings.find(b=>b.id==='barn').door).length-1<=36,'Keep the daily farmhouse-to-barn route short');
assert(plan.yards.length>=6,'Each main building gets a separate yard/forecourt');
console.log(JSON.stringify({grid:[64,44],areaRatio:4,walkable:walkable.size,reachable:targets.map(t=>({id:t.id,steps:findRoute(plan,home,t.point).length-1}))},null,2));
