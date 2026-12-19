import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import ts from 'typescript';
const cache=new Map();
function load(path){const file=resolve(path);if(file.endsWith('villageExpansion.ts'))return {EXPANDED_VILLAGE_ENABLED:false};if(cache.has(file))return cache.get(file).exports;const m={exports:{}};cache.set(file,m);new Function('module','exports','require',ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(m,m.exports,p=>load(resolve(dirname(file),p+'.ts')));return m.exports;}
const terrain=load('src/game/codeVillage/terrain.ts');
const world=load('src/game/worldTerrain.ts');
const source=load('src/game/codeVillage/source.ts');
const registry=load('src/game/codeVillage/registry.ts');
const types=new Set();
for(let y=0;y<22;y++)for(let x=0;x<32;x++) {
  const kind=terrain.codeTerrainAt(x,y);types.add(kind);
  const water=world.isWorldWaterCell('farm-village',x,y)||world.REGION_TERRAIN_MASKS['farm-village'][y][x]==='~';
  assert.equal(kind==='water',water,`water mismatch at${x},${y}`);
  if(!water)assert.equal(kind==='border',world.REGION_TERRAIN_MASKS['farm-village'][y][x]==='#');
}
assert.equal(types.size,5);
const seasonalMaps = [];
for (const season of ['spring', 'summer', 'autumn', 'winter']) {
  const url = `/assets/seasons-v1/maps/farm-village-${season}.png`;
  assert.equal(source.codeAssetFromSource(url), url, 'Village sprites use the original seasonal backdrop');
  assert.equal(registry.getVillageImageUrl(url), url, 'The DOM floor and minimap share the Phaser source');
  const png = readFileSync('public' + url);
  assert.equal(png.toString('ascii', 1, 4), 'PNG');
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [512, 352]);
  assert(seasonalMaps.every(other => !png.equals(other)), 'Each season has distinct terrain artwork');
  seasonalMaps.push(png);
}
const otherRegion = '/assets/seasons-v1/maps/whisper-forest-spring.png';
assert.equal(registry.getVillageImageUrl(otherRegion), otherRegion);
const { createBuildingArt } = load('src/game/codeVillage/buildings.ts');
for (const crops of [['potato', 'potato'], ['corn', 'carrot']]) {
  const asset = ['code-village:building:market-stall', ...crops].join(':');
  assert.deepEqual(registry.getCodeVillageArt(asset), createBuildingArt('market-stall', [...crops, '']),
    'Two remaining crops leave the third basket empty');
}
const sprite=(id,asset)=>({id,asset,x:32,y:64,width:48,height:64,depth:40});
const snapshot={region:'farm-village',mapAsset:'/assets/seasons-v1/maps/farm-village-spring.png',environment:{season:{id:'spring'}},
  player:sprite('player','/assets/art-remaster-v2/runtime/player/right-0.png'),
  entities:[sprite('entity-barn','/assets/art-remaster-v2/runtime/buildings/barn.png'),sprite('entity-villageKeeper','/assets/art-remaster-v2/runtime/npcs/lumi/down-1.png'),sprite('entity-board','/assets/art-remaster-v2/runtime/first-route/quest-board.png')],
  fences:[sprite('fence-a','/assets/pixellab/ranch-fences-v1/fence-horizontal.png')],
  effects:[sprite('ambient','/assets/art-remaster-v1/effects/smoke.png')],
  plots:[{ground:sprite('soil','/assets/art-remaster-v1/tiles/soil/tilled.png'),crop:sprite('crop','/assets/art-remaster-v1/crops/potato/ready.png')}],
  animals:[{body:sprite('animal-cow','/assets/art-remaster-v1/animals/cow/walk-1.png'),product:sprite('milk','/assets/art-remaster-v1/items/products/milk.png')}]
};
const before=JSON.stringify(snapshot);
const projected=source.projectCodeVillageSnapshot(snapshot,{player:{facing:'right',moving:true},'entity-villageKeeper':{facing:'down',moving:false}});
assert.equal(JSON.stringify(snapshot),before,'Original snapshots must remain unchanged');
assert.equal(projected.mapAsset, snapshot.mapAsset, 'Hand-drawn actors keep the original map');
assert(projected.codeVillage);assert.equal(projected.player.frames.length,16);assert(projected.player.idleAsset.endsWith(':idle'));
assert.equal(projected.entities[1].frames,undefined);
for(const s of [projected.player,...projected.entities,...projected.fences,...projected.effects,...projected.plots.flatMap(p=>[p.ground,p.crop]),...projected.animals.flatMap(a=>[a.body,a.product])]) {
  const art = registry.getCodeVillageArt(s.asset);
  assert(s.asset.startsWith('code-village:'));assert(art.rects.length>0);
  assert.equal(registry.getCodeVillageArt(s.asset), art, 'Sprite drawing commands are cached');
  assert.equal(s.depth,40);
}
const action=source.projectCodeVillageSnapshot(snapshot,{player:{facing:'left',moving:false,action:'hoe',frame:1}}).player;
assert.equal(projected.player.x,snapshot.player.x);
assert.equal(projected.fences[0].width,32,'Generated fence fits one logical tile without legacy image overhang');
assert.equal(action.frames,undefined);assert.equal(action.idleAsset,undefined,'Action must not be overwritten by idle');
assert.equal(registry.getCodeVillageArt(action.asset).width,32);
for(const room of ['farmhouse','shop','barn','hana-cottage','jun-cottage'])assert.equal(registry.getCodeVillageArt('code-village:room:'+room).width,384);
console.log('Village art passed: 704 terrain cells, four original seasonal maps, cached pixel sprites and action preservation');
