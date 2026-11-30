import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {pathToFileURL} from 'node:url';
import ts from 'typescript';
import {createWalkable} from '../public/planning/village-layout.mjs';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE_PATH).href);
const url='http://127.0.0.1:4194/?village=expanded',out=process.env.EXPANDED_TEST_OUTPUT??'.omx/state/expanded-village/play';
const visualOnly=process.argv.includes('--visual');
mkdirSync(`${out}/recordings`,{recursive:true});
const modules=new Map(),simulationWindow={location:new URL(url)};
function game(file){file=resolve(file);if(modules.has(file))return modules.get(file).exports;const module={exports:{}};modules.set(file,module);
  if(file.endsWith('.json'))module.exports=JSON.parse(readFileSync(file,'utf8'));
  else new Function('module','exports','require','window','URLSearchParams',ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText)(module,module.exports,id=>game(resolve(dirname(file),id.endsWith('.json')?id:`${id}.ts`)),simulationWindow,URLSearchParams);
  return module.exports;
}
const world=game('src/game/openWorld.ts'),layout=game('src/game/villageLayout.ts'),life=game('src/game/villageLife.ts'),rooms=game('src/game/interiorWorld.ts'),expansion=game('src/game/villageExpansion.ts');
const plannedRoads=createWalkable(expansion.EXPANDED_VILLAGE_PLAN);
const expandedBounds=world.getRegionWorldSize('farm-village');
const projectedBounds=game('src/game/isometricVillage.ts').getVillageProjectionSize(expandedBounds.width*32,expandedBounds.height*32);
const directions={up:[0,-1,'ArrowUp'],down:[0,1,'ArrowDown'],left:[-1,0,'ArrowLeft'],right:[1,0,'ArrowRight']};
const read=page=>page.locator('[data-ui-pass="mossbell-farm-game"]').evaluate(el=>({...el.dataset}));
async function assertQuiet(page,context){
  const state=await read(page);
  assert.equal(state.dialogueOpen,'false',`${context}: no unsolicited dialogue`);
  assert.equal(state.dialogueBarHeight,'0',`${context}: no idle narration strip`);
  assert.equal(await page.locator('[data-dialogue-box="game-dialogue"]').count(),0,`${context}: no proximity copy in the DOM`);
}
const browser=await chromium.launch({channel:'msedge',headless:true}),reports=[],errors=[];
async function press(page,mobile,selector){if(mobile)await page.locator(selector).tap();else await page.locator(selector).click();}
async function move(page,mobile,direction,report){report.moves++;if(mobile)await page.locator(`[data-direction="${direction}"]`).tap();else await page.keyboard.press(directions[direction][2]);await page.waitForTimeout(185);}
async function action(page,mobile,report){report.interactions++;if(mobile)await page.locator('.touch-action').tap();else await page.keyboard.press('KeyE');await page.waitForTimeout(100);}
async function dismiss(page,mobile,report){
  if(await page.getByRole('button',{name:'Skip story scene',exact:true}).count())await page.getByRole('button',{name:'Skip story scene',exact:true}).click();
  for(let i=0;i<12;i++){if(Number((await read(page)).dialoguePageCount)===0)return;await action(page,mobile,report);}
  throw new Error('Dialogue did not close');
}
async function tool(page,mobile,id,report){await dismiss(page,mobile,report);await press(page,mobile,`[data-quick-tool="${id}"]`);await page.waitForTimeout(60);}
function blocked(state,x,y,roadsOnly){
  if(state.currentScene==='interior')return x<0||x>=24||y<0||y>=16||rooms.isInteriorBlocked(state.currentInterior,x,y);
  const bounds=world.getRegionWorldSize(state.currentRegion);
  if(x<1||y<1||x>bounds.width-2||y>bounds.height-2||world.isRegionBlocked(state.currentRegion,x,y))return true;
  if(state.currentRegion!=='farm-village')return false;
  if(roadsOnly&&!plannedRoads.has(`${x},${y}`))return true;
  if(life.isSolidRanchFenceCell(life.DEFAULT_RANCH_FENCE_PIECES,x,y))return true;
  const post=world.FAST_TRAVEL_POSTS['farm-village'];if(post.x===x&&post.y===y)return true;
  return Object.entries(layout.VILLAGE_PROP_LAYOUT).some(([id,b])=>id!=='cropPatch'&&x>=b.x&&x<b.x+b.w&&y>=b.y&&y<b.y+b.h);
}
function route(state,x,y,avoided,roadsOnly){const queue=[{x:Number(state.playerX),y:Number(state.playerY),path:[]}],seen=new Set([`${state.playerX},${state.playerY}`]);
  for(const at of queue){if(at.x===x&&at.y===y)return at.path;for(const [direction,[dx,dy]] of Object.entries(directions)){
    const nx=at.x+dx,ny=at.y+dy,key=`${nx},${ny}`;if(seen.has(key)||avoided.has(key)||blocked(state,nx,ny,roadsOnly))continue;seen.add(key);queue.push({x:nx,y:ny,path:[...at.path,direction]});
  }}throw new Error(`No route to ${x},${y}`);
}
async function sampleCamera(page,report){if(!(await page.locator('[data-phaser-host]').count()))return;
  const sample=await page.locator('[data-phaser-host]').evaluate(host=>{const key=Object.keys(host).find(k=>k.startsWith('__reactFiber$'));for(let f=host[key];f;f=f.return)for(let h=f.memoizedState;h;h=h.next){const g=h.memoizedState?.current;if(!g?.scene?.getScene)continue;const s=g.scene.getScene('WorldScene'),p=s.children.getByName('player');return {x:p.x,y:p.y,w:p.displayWidth,h:p.displayHeight,depth:p.depth,texture:p.texture.key,cameraX:Number(g.canvas.dataset.phaserCameraTargetX),cameraY:Number(g.canvas.dataset.phaserCameraTargetY),width:s.snapshot.worldWidth,height:s.snapshot.worldHeight,zoom:g.scene.getScene('WorldScene').cameras.main.zoom};}});
  assert(sample);assert.equal(sample.width,projectedBounds.width);assert.equal(sample.height,projectedBounds.height);
  assert(Math.abs(sample.cameraX-(sample.x+sample.w/2))<.05);assert(Math.abs(sample.cameraY-(sample.y+sample.h-2))<.05);
  report.samples.push(sample);
}
async function walk(page,mobile,x,y,report,roadsOnly=true){await dismiss(page,mobile,report);if((await read(page)).currentScene==='outside')await tool(page,mobile,'watering-can',report);
  const avoided=new Set();for(let retry=0;retry<24;retry++){
    const state=await read(page);let path;try{path=route(state,x,y,avoided,roadsOnly);}catch(error){if(!avoided.size)throw error;avoided.clear();await page.waitForTimeout(300);continue;}
    let obstruction=false;for(const direction of path){const before=await read(page);await move(page,mobile,direction,report);const after=await read(page);
      if(before.playerX===after.playerX&&before.playerY===after.playerY){const [dx,dy]=directions[direction];avoided.add(`${Number(before.playerX)+dx},${Number(before.playerY)+dy}`);obstruction=true;break;}
      if(after.currentScene==='outside')await sampleCamera(page,report);
    }if(!obstruction){assert.deepEqual([(await read(page)).playerX,(await read(page)).playerY],[String(x),String(y)]);return;}
  }throw new Error(`Movement remained blocked to ${x},${y}`);
}
async function enter(page,mobile,id,report){await action(page,mobile,report);await page.locator(`[data-current-interior="${id}"][data-interior-transition="idle"]`).waitFor();await dismiss(page,mobile,report);}
async function leave(page,mobile,report){await walk(page,mobile,11,14,report);assert.equal((await read(page)).nearbyObject,'exitDoor');await action(page,mobile,report);await page.locator('[data-current-scene="outside"][data-interior-transition="idle"]').waitFor();await page.locator('[data-phaser-status="ready"]').waitFor();await dismiss(page,mobile,report);}
async function shot(page,name){await page.waitForTimeout(220);await page.screenshot({path:`${out}/${name}.png`});}
try{
 for(const mobile of [false,true]){
  const name=mobile?'mobile':'desktop',viewport=mobile?{width:844,height:390}:{width:1440,height:900};
  const context=await browser.newContext({viewport,hasTouch:mobile,isMobile:mobile,recordVideo:{dir:`${out}/recordings`,size:viewport}});
  const report={name,passed:false,moves:0,interactions:0,samples:[],checkpoints:[]};reports.push(report);
  const original=await context.newPage();await original.goto('http://127.0.0.1:4193/',{waitUntil:'networkidle'});await original.getByRole('button',{name:'NEW GAME',exact:true}).click();await original.locator('[data-phaser-status="ready"]').waitFor();const originalBefore=await read(original);
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(['error','warning'].includes(m.type()))errors.push(`${m.text()} ${m.location().url}`);});
  try{
   await page.goto(url,{waitUntil:'networkidle'});await page.getByRole('button',{name:'NEW GAME',exact:true})[mobile?'tap':'click']();await page.locator('[data-phaser-status="ready"]').waitFor();
   assert.equal((await read(page)).expandedVillage,'true');assert.equal((await read(page)).mapGrid,'64x44');assert.deepEqual([(await read(page)).playerX,(await read(page)).playerY],['10','11']);
   await shot(page,`${name}-home`);await assertQuiet(page,'new game');report.checkpoints.push('new-game');
   if(visualOnly){
     await walk(page,mobile,10,13,report);await walk(page,mobile,33,13,report);await walk(page,mobile,34,19,report);await move(page,mobile,'up',report);await shot(page,`${name}-bell`);
     await walk(page,mobile,39,26,report);await press(page,mobile,'.gear-button');await page.getByRole('button',{name:'MAP',exact:true})[mobile?'tap':'click']();
     const mapInfo=await page.locator('.local-map-artwork').evaluate(el=>({width:Number(el.dataset.worldWidth),height:Number(el.dataset.worldHeight)}));
     assert.deepEqual(mapInfo,{width:64*32,height:44*32});
     const position=await page.locator('.mini-map .map-player').evaluate(el=>[parseFloat(el.style.left),parseFloat(el.style.top)]);
     assert(Math.abs(position[0]-39.5/64*100)<.001 && Math.abs(position[1]-26.5/44*100)<.001, 'The player marker must align beyond the original map bounds');
     assert(await page.locator('[data-map-sprite="entity-market"]').isVisible());await shot(page,`${name}-map`);await press(page,mobile,'.settings-close');
     await page.goto('http://127.0.0.1:4194/',{waitUntil:'networkidle'});await page.waitForURL('**/?village=expanded');
     await page.getByRole('button',{name:'CONTINUE',exact:true})[mobile?'tap':'click']();await page.locator('[data-phaser-status="ready"]').waitFor();assert.equal((await read(page)).playerX,'39');assert.equal((await read(page)).playerY,'26');assert.equal((await read(page)).mapGrid,'64x44');
     report.checkpoints.push('street-walk','expanded-local-map','bare-origin-save-protection');
   }else{
   await walk(page,mobile,9,11,report);await move(page,mobile,'left',report);assert.equal((await read(page)).nearbyObject,'mailbox');await action(page,mobile,report);assert.equal((await read(page)).questStage,'visit-seed-shop');await dismiss(page,mobile,report);report.checkpoints.push('mailbox');
   await walk(page,mobile,10,10,report);await move(page,mobile,'up',report);assert.equal((await read(page)).playerY,'10','House wall blocks input');await enter(page,mobile,'farmhouse',report);await leave(page,mobile,report);report.checkpoints.push('farmhouse-entry-return');
   await walk(page,mobile,31,21,report);await move(page,mobile,'up',report);
   assert.equal((await read(page)).nearbyObject,'villageKeeper','The plaza resident must be reachable through the street');await assertQuiet(page,'approaching NPC');
   if(!mobile){await page.locator('[data-phaser-canvas]').click({position:{x:20,y:200}});await page.keyboard.press('Space');await page.waitForTimeout(100);await assertQuiet(page,'Space must not start interaction');}
   await action(page,mobile,report);assert.equal((await read(page)).dialogueOpen,'true');await shot(page,`${name}-explicit-dialogue`);await dismiss(page,mobile,report);await assertQuiet(page,'closing NPC dialogue');report.checkpoints.push('keeper-dialogue');
   await walk(page,mobile,34,19,report);await move(page,mobile,'up',report);assert.equal((await read(page)).nearbyObject,'oldBell');await shot(page,`${name}-bell`);await action(page,mobile,report);await dismiss(page,mobile,report);report.checkpoints.push('bell-interaction');
   await walk(page,mobile,46,16,report);await move(page,mobile,'up',report);await enter(page,mobile,'shop',report);
   await page.reload({waitUntil:'networkidle'});await page.getByRole('button',{name:'CONTINUE',exact:true})[mobile?'tap':'click']();await page.locator('[data-current-scene="interior"]').waitFor();await dismiss(page,mobile,report);
   await walk(page,mobile,7,8,report);await action(page,mobile,report);await press(page,mobile,'[data-shop-seed="potato"] .buy-button');assert.equal(await page.locator('.inventory-gold').getAttribute('data-gold'),'340');await press(page,mobile,'.commerce-close');await leave(page,mobile,report);
   assert.equal((await read(page)).playerX,'46','Reloaded shop preserves its x>31 return coordinate');await shot(page,`${name}-market`);report.checkpoints.push('shop-purchase-reload-return');
   await walk(page,mobile,19,28,report,false);await move(page,mobile,'down',report);await tool(page,mobile,'hoe',report);await assertQuiet(page,'selecting hoe');await action(page,mobile,report);assert.equal((await read(page)).farmActionFeedback,'till');await assertQuiet(page,'tilling');
   for(let harvest=0;harvest<3;harvest++){
     await tool(page,mobile,'seeds',report);await action(page,mobile,report);assert.equal((await read(page)).farmActionFeedback,'plant');await assertQuiet(page,'planting');
     await tool(page,mobile,'watering-can',report);await action(page,mobile,report);assert.equal((await read(page)).farmActionFeedback,'water');await assertQuiet(page,'watering');
     await page.waitForFunction(()=>Number(document.querySelector('[data-ui-pass]').dataset.farmReadyCount)>0,null,{timeout:10000});await assertQuiet(page,'crop ripening');await action(page,mobile,report);assert.equal((await read(page)).farmActionFeedback,'harvest');await assertQuiet(page,'harvesting');
   }
   assert.equal((await read(page)).harvestCount,'3');await shot(page,`${name}-harvest`);report.checkpoints.push('three-harvests');
   await walk(page,mobile,22,28,report,false);await move(page,mobile,'down',report);await tool(page,mobile,'hoe',report);
   const plotsBefore=Number((await read(page)).farmPlotCount);assert.equal((await read(page)).farmBuildTarget,'field-22-30');await action(page,mobile,report);
   assert.equal(Number((await read(page)).farmPlotCount),plotsBefore+1);assert.equal((await read(page)).farmActionFeedback,'till');await assertQuiet(page,'creating a new plot');report.checkpoints.push('quiet-new-plot');
   // The plot is off the road network. Walk across its grass verge before
   // resuming the road-only demonstration route to the barn.
   await walk(page,mobile,19,27,report,false);
   await walk(page,mobile,10,31,report);await move(page,mobile,'up',report);await enter(page,mobile,'barn',report);assert.equal((await read(page)).questStage,'deliver-market');await leave(page,mobile,report);
   const [marketX,marketY]=expansion.EXPANDED_VILLAGE_PLAN.buildings.find(building=>building.id==='market').door;
   await walk(page,mobile,marketX,marketY,report);await move(page,mobile,'up',report);assert.equal((await read(page)).nearbyObject,'market');
   assert.equal((await read(page)).marketStock,'0');await action(page,mobile,report);assert.equal((await read(page)).questStage,'complete');assert.equal((await read(page)).marketStock,'3');
   await dismiss(page,mobile,report);await shot(page,`${name}-quest-complete`);report.checkpoints.push('first-quest-complete');
   await page.reload({waitUntil:'networkidle'});await page.getByRole('button',{name:'CONTINUE',exact:true})[mobile?'tap':'click']();await page.locator('[data-phaser-status="ready"]').waitFor();assert.equal((await read(page)).questStage,'complete');assert.equal((await read(page)).marketStock,'3');assert.equal(Number((await read(page)).playerX),marketX);report.checkpoints.push('expanded-save-restored');
   }
   if(mobile){const beforeRotate=await read(page);await page.setViewportSize({width:390,height:844});await page.waitForTimeout(170);await page.setViewportSize(viewport);await page.waitForTimeout(220);assert.equal((await read(page)).playerX,beforeRotate.playerX);report.checkpoints.push('rotation');}
   await original.reload({waitUntil:'networkidle'});await original.getByRole('button',{name:'CONTINUE',exact:true}).click();await original.locator('[data-phaser-status="ready"]').waitFor();const originalAfter=await read(original);
   for(const key of ['playerX','playerY','questStage','harvestCount'])assert.equal(originalAfter[key],originalBefore[key],`Original origin state changed: ${key}`);assert.equal(originalAfter.mapGrid,'32x22');report.checkpoints.push('original-origin-preserved');
   if(!visualOnly){
     await page.clock.install();const beforeDay=await read(page);assert.equal(beforeDay.timeMode,'auto');
     await page.clock.fastForward(90_100);await page.waitForFunction(day=>Number(document.querySelector('[data-ui-pass]').dataset.villageDay)>day,Number(beforeDay.villageDay));
     await assertQuiet(page,'automatic next day');assert.equal((await read(page)).harvestCount,beforeDay.harvestCount);
     await action(page,mobile,report);assert.equal((await read(page)).dialogueOpen,'true');const dialogueCopy=await page.locator('[data-dialogue-box]').innerText();
     await page.clock.fastForward(90_100);assert.equal(await page.locator('[data-dialogue-box]').innerText(),dialogueCopy,'An automatic day must not replace the current E dialogue');
     await dismiss(page,mobile,report);await assertQuiet(page,'closing after automatic day');report.checkpoints.push('quiet-auto-day');
   }
   assert(!await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth));report.passed=true;console.log(`PASS ${name}: ${report.checkpoints.join(', ')}`);
  }catch(error){report.error=error.message;await shot(page,`${name}-failure`).catch(()=>{});throw error;}
  finally{const video=page.video();await context.close();report.video=await video.path();writeFileSync(`${out}/results.json`,JSON.stringify({date:new Date().toISOString(),reports,errors},null,2));}
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close();writeFileSync(`${out}/results.json`,JSON.stringify({date:new Date().toISOString(),reports,errors},null,2));}
