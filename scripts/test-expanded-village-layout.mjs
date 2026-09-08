import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';

function profile(port='4194',search='?village=expanded'){
  const cache=new Map();
  function load(file){file=resolve(file);if(cache.has(file))return cache.get(file);if(file.endsWith('.json'))return JSON.parse(readFileSync(file,'utf8'));
    const exports={};cache.set(file,exports);const code=ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true,resolveJsonModule:true}}).outputText;
    runInNewContext(code,{exports,URLSearchParams,window:{location:{hostname:'127.0.0.1',port,search}},require(id){let target=resolve(dirname(file),id);if(!existsSync(target))target+='.ts';return load(target);}});return exports;
  }return load;
}
for(const port of ['4193','5173'])assert.equal(profile(port)('src/game/villageExpansion.ts').EXPANDED_VILLAGE_ENABLED,false,'Never reuse the original game origin for expanded saves');
assert.equal(profile('4194','')('src/game/villageExpansion.ts').EXPANDED_VILLAGE_ENABLED,false);
assert.equal(profile('4194','')('src/game/villageExpansion.ts').EXPANDED_VILLAGE_ORIGIN,true,'The dedicated origin must be recognized even when its query flag is missing');
const load=profile(),layout=load('src/game/villageLayout.ts'),farm=load('src/game/farmLoop.ts'),life=load('src/game/villageLife.ts');
assert.equal(layout.VILLAGE_BUILDING_LAYOUT.farmhouse.x,8);
assert.equal(layout.VILLAGE_BUILDING_LAYOUT.workshop.x,44);
assert.equal(layout.VILLAGE_PROP_LAYOUT.oldBell.x,33);
assert.equal(layout.VILLAGE_PROP_LAYOUT.mailbox.y,11);
assert.equal(farm.createInitialFarmState().plots[0].y,29);
assert.equal(farm.FARM_WORLD_BOUNDS.maxY,42);
const fences=life.createInitialVillageLifeState().fencePieces;
assert(fences.some(p=>p.kind==='gate'&&p.x===9&&p.y===40));
assert.equal(life.normalizeVillageLifeState(life.createInitialVillageLifeState()).fencePieces.length,fences.length,'Expanded fence rows survive reload normalization');
assert(life.getAnimalPosition('cow-1','day').y>35);
const room=load('src/game/interiorWorld.ts');
const restored=room.normalizeInteriorSave({version:2,currentInterior:'shop',lastOutdoor:{region:'farm-village',position:{x:46,y:16,facing:'up'}}});
assert.equal(restored.lastOutdoor.position.x,46,'Reloading an interior must not clamp an expanded return point to x29');
const expansion=load('src/game/villageExpansion.ts');
for(const item of expansion.EXPANDED_SCENERY){
  assert(existsSync(`public${item.asset}`));
  assert(item.x>=0&&item.y>=0&&item.x+item.width<=2048&&item.y+item.height<=1408,'Scenery canvases must fit inside the map, including the northern tree canopy');
  if(item.solid){assert(expansion.isExpandedTerrainBlocked(item.cellX,item.cellY));assert(!expansion.EXPANDED_VILLAGE_PLAN.roads.some(r=>item.cellX>=r.x&&item.cellX<r.x+r.w&&item.cellY>=r.y&&item.cellY<r.y+r.h),'Tree/lamp trunks must leave the road clear');}
}
const original=profile('4193');
assert.equal(original('src/game/villageLayout.ts').VILLAGE_BUILDING_LAYOUT.farmhouse.x,2);
assert.equal(original('src/game/farmLoop.ts').createInitialFarmState().plots[0].y,11);
assert.equal(original('src/game/villageLife.ts').RANCH_AREA_BOUNDS.minY,14);
console.log('Expanded layout, farm/ranch persistence and dedicated-origin guard passed');
