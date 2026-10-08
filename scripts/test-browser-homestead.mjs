import assert from 'node:assert/strict';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { pathToFileURL } from 'node:url';
import ts from 'typescript';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE_PATH).href);
const out=process.env.HOMESTEAD_TEST_OUTPUT??'.omx/state/homestead-scene/play';
mkdirSync(out,{recursive:true});
const browser=await chromium.launch({channel:'msedge',headless:true});
const errors=[],reports=[];
const read=page=>page.locator('[data-homestead-pilot]').evaluate(el=>({...el.dataset}));
const keys={up:'ArrowUp',down:'ArrowDown',left:'ArrowLeft',right:'ArrowRight'};
const deltas={up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]};
const cache=new Map();
function load(file){file=resolve(file);if(cache.has(file))return cache.get(file).exports;const m={exports:{}};cache.set(file,m);
  if(file.endsWith('.json'))m.exports=JSON.parse(readFileSync(file,'utf8'));
  else new Function('module','exports','require',ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText)(m,m.exports,id=>load(resolve(dirname(file),id.endsWith('.json')?id:`${id}.ts`)));return m.exports;}
async function move(page,touch,direction){if(touch)await page.locator(`[data-direction="${direction}"]`).tap();else await page.keyboard.press(keys[direction]);await page.waitForTimeout(190);}
async function action(page,touch){if(touch)await page.locator('.touch-action').tap();else await page.keyboard.press('KeyE');await page.waitForTimeout(160);}
async function walk(page,touch,x,y){const domain=load('src/game/homesteadPilot.ts'),state=await read(page),queue=[{x:+state.playerX,y:+state.playerY,path:[]}],seen=new Set();
  for(const at of queue){const key=`${at.x},${at.y}`;if(seen.has(key))continue;seen.add(key);if(at.x===x&&at.y===y){for(const d of at.path)await move(page,touch,d);assert.deepEqual([(await read(page)).playerX,(await read(page)).playerY],[String(x),String(y)]);return;}
    for(const [d,[dx,dy]] of Object.entries(deltas)){const nx=at.x+dx,ny=at.y+dy;if(domain.canStandInHomestead(nx,ny,state.location))queue.push({x:nx,y:ny,path:[...at.path,d]});}}
  throw new Error(`No route to ${x},${y}`);
}
async function rendered(page){return page.locator('[data-phaser-host]').evaluate(host=>{const key=Object.keys(host).find(k=>k.startsWith('__reactFiber$'));for(let f=host[key];f;f=f.return)for(let h=f.memoizedState;h;h=h.next){const game=h.memoizedState?.current;if(!game?.scene?.getScene)continue;const s=game.scene.getScene('WorldScene'),p=s.children.getByName('player'),tree=s.children.getByName('homestead-oak-foreground'),c=s.cameras.main;return {playerDepth:p.depth,treeDepth:tree?.depth,scrollX:c.scrollX,scrollY:c.scrollY,zoom:c.zoom};}});}
try {for(const touch of [false,true]){
  const name=touch?'mobile':'desktop',viewport=touch?{width:844,height:390}:{width:1440,height:900};
  const context=await browser.newContext({viewport,hasTouch:touch,isMobile:touch,recordVideo:{dir:`${out}/video`,size:viewport}});
  const page=await context.newPage(),videoStartedAt=Date.now();page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(['warning','error'].includes(m.type()))errors.push(m.text());});
  page.on('response',r=>{if(r.status()>=400)errors.push(`${r.status()} ${r.url()}`);});
  const report={name,passed:false};reports.push(report);
  try{
    await page.goto('http://127.0.0.1:4194/?village=expanded',{waitUntil:'networkidle'});await page.getByRole('button',{name:'NEW GAME',exact:true}).click();await page.locator('[data-phaser-status="ready"]').waitFor();
    const original=await page.locator('[data-ui-pass="mossbell-farm-game"]').evaluate(el=>({...el.dataset}));
    await page.goto('http://127.0.0.1:4194/?village=expanded&scene=homestead',{waitUntil:'networkidle'});await page.locator('[data-homestead-pilot]').waitFor({timeout:3000});await page.locator('[data-phaser-status="ready"]').waitFor();await page.waitForTimeout(300);
    assert.equal((await read(page)).location,'yard');assert.equal((await read(page)).dialogueOpen,'false');await page.screenshot({path:`${out}/${name}-yard.png`});
    const frame=await page.locator('[data-phaser-host]').boundingBox();assert(Math.abs(frame.x*2+frame.width-viewport.width)<2,'Artwork must be centered horizontally');assert(Math.abs(frame.y*2+frame.height-viewport.height)<2,'Artwork must be centered vertically');
    await page.keyboard.down('ArrowRight');await page.waitForTimeout(40);await page.setViewportSize({width:viewport.width-10,height:viewport.height});await page.waitForTimeout(60);const resized=await read(page);await page.waitForTimeout(420);assert.deepEqual([(await read(page)).playerX,(await read(page)).playerY],[resized.playerX,resized.playerY],'Resize clears held keys even when the fitted canvas size does not change');await page.keyboard.up('ArrowRight');await page.setViewportSize(viewport);await page.waitForTimeout(100);
    const camera=await rendered(page);await walk(page,touch,16,8);await move(page,touch,'up');assert.equal((await read(page)).playerY,'8','House wall blocks walking');
    await action(page,touch);await page.locator('[data-homestead-pilot][data-location="interior"][data-ready="true"]').waitFor();await page.screenshot({path:`${out}/${name}-interior.png`});
    await walk(page,touch,11,14);await action(page,touch);await page.locator('[data-homestead-pilot][data-location="yard"][data-ready="true"]').waitFor();
    await walk(page,touch,13,9);await move(page,touch,'up');assert.equal((await read(page)).dialogueOpen,'false');await action(page,touch);assert.equal((await read(page)).dialogueOpen,'true');await page.keyboard.press('ArrowRight');assert.equal((await read(page)).playerX,'13','Letter locks world movement');await page.screenshot({path:`${out}/${name}-mail.png`});await action(page,touch);assert.equal((await read(page)).dialogueOpen,'false');
    report.walkClipStart=(Date.now()-videoStartedAt)/1000;await walk(page,touch,25,14);await page.waitForTimeout(350);const behind=await rendered(page);assert(behind.playerDepth<behind.treeDepth);await page.screenshot({path:`${out}/${name}-behind-tree.png`});
    await walk(page,touch,27,17);await page.waitForTimeout(350);const front=await rendered(page);assert(front.playerDepth>front.treeDepth);await page.screenshot({path:`${out}/${name}-front-tree.png`});
    report.walkClipEnd=(Date.now()-videoStartedAt)/1000;
    assert.deepEqual([front.scrollX,front.scrollY,front.zoom],[camera.scrollX,camera.scrollY,camera.zoom],'Camera holds the full illustrated scene');
    if(touch){const before=await read(page);await page.setViewportSize({width:390,height:844});await page.waitForTimeout(200);await page.setViewportSize(viewport);await page.waitForTimeout(200);assert.deepEqual([(await read(page)).playerX,(await read(page)).playerY],[before.playerX,before.playerY]);}
    assert(!await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth));await page.getByRole('link',{name:'기존 마을'}).click();await page.getByRole('button',{name:'CONTINUE',exact:true}).click();await page.locator('[data-phaser-status="ready"]').waitFor();const restored=await page.locator('[data-ui-pass="mossbell-farm-game"]').evaluate(el=>({...el.dataset}));
    for(const key of ['playerX','playerY','questStage','harvestCount'])assert.equal(restored[key],original[key],`Original save preserved: ${key}`);
    report.passed=true;console.log(`PASS ${name}: fixed composition, walls, home round trip, E-only mail, occlusion, original save, rotation`);
  }catch(e){report.error=e.message;await page.screenshot({path:`${out}/${name}-failure.png`});throw e;}finally{const video=page.video();await context.close();report.video=await video.path();}
}assert.deepEqual(errors,[]);}finally{await browser.close();writeFileSync(`${out}/results.json`,JSON.stringify({reports,errors},null,2));}
