import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE_PATH).href);
const out='.omx/state/farmhouse-frontage';
mkdirSync(`${out}/recordings`,{recursive:true});
const browser=await chromium.launch({channel:'msedge',headless:true});
const errors=[],reports=[];
const keys={up:'ArrowUp',down:'ArrowDown',left:'ArrowLeft',right:'ArrowRight'};
async function state(page){return page.locator('[data-ui-pass]').evaluate(el=>({x:Number(el.dataset.playerX),y:Number(el.dataset.playerY),scene:el.dataset.currentScene,frontage:el.dataset.frontagePreview,dialogue:el.dataset.dialogueOpen}));}
async function scene(page){return page.locator('[data-phaser-host]').evaluate(host=>{
  const key=Object.keys(host).find(key=>key.startsWith('__reactFiber$'));
  for(let f=host[key];f;f=f.return)for(let h=f.memoizedState;h;h=h.next){
    const g=h.memoizedState?.current;if(!g?.scene?.getScene||!g.canvas)continue;
    const s=g.scene.getScene('WorldScene'),p=s.children.getByName('player'),house=s.children.getByName('entity-farmhouse');
    return {x:p.x,y:p.y,texture:p.texture.key,depth:p.depth,houseX:house.x,houseTexture:house.texture.key,grounded:s.snapshot.groundedMovement,
      cameraX:Number(g.canvas.dataset.phaserCameraTargetX),cameraY:Number(g.canvas.dataset.phaserCameraTargetY),
      map:s.children.getByName('outdoor-world-map').texture.key};
  }
});}
async function move(page,mobile,direction){
  if(mobile)await page.locator(`[data-direction="${direction}"]`).tap();
  else await page.keyboard.press(keys[direction]);
  await page.waitForTimeout(185);
}
async function interact(page,mobile){if(mobile)await page.locator('[data-action="interact"]').tap();else await page.keyboard.press('KeyE');}
try{
  for(const mobile of [false,true]){
    const name=mobile?'mobile':'desktop',viewport=mobile?{width:844,height:390}:{width:1440,height:900};
    const context=await browser.newContext({viewport,hasTouch:mobile,isMobile:mobile,recordVideo:{dir:`${out}/recordings`,size:viewport}});
    const page=await context.newPage();
    page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(['error','warning'].includes(m.type()))errors.push(m.text());});
    await page.goto('http://127.0.0.1:4193/?village=frontage',{waitUntil:'networkidle'});
    await page.getByRole('button',{name:'NEW GAME',exact:true})[mobile?'tap':'click']();
    await page.locator('[data-phaser-status=ready]').waitFor();
    await move(page,mobile,'right');await move(page,mobile,'right');await page.waitForTimeout(350);
    assert.deepEqual([...(Object.values(await state(page)).slice(0,2))],[4,7]);
    await page.screenshot({path:`${out}/${name}-frontage.png`});
    const first=await scene(page);
    assert.equal(first.houseX,80);assert(first.houseTexture.endsWith('/buildings/farmhouse.png'));
    assert(first.map.endsWith('/maps/farm-village-spring.png'));assert(first.texture.endsWith('/right-1.png'));
    await move(page,mobile,'up');await page.waitForTimeout(280);
    assert.equal((await state(page)).y,7,'The original farmhouse collision must still block walking into the wall');
    assert((await scene(page)).texture.endsWith('/up-1.png'),'Wall contact must settle on neutral pose');
    const samples=[];
    // Ordinary controls around the existing collision rectangles; no save/state injection.
    for(const [direction,count] of [['right',6],['up',5],['left',6],['right',6],['down',5],['left',6]]){
      for(let i=0;i<count;i++){
        // Sample during travel, not only at the end of each tile (which can
        // legitimately be neutral after a short tap finishes).
        const trace=(async()=>{for(let frame=0;frame<8;frame++){
          await page.waitForTimeout(20);const sample=await scene(page);samples.push(sample);
          assert(Math.abs(sample.cameraX-(sample.x+24))<0.01,'Camera X follows the rendered original sprite');
          assert(Math.abs(sample.cameraY-(sample.y+62))<0.01,'Camera Y follows actual boot baseline');
        }})();
        await Promise.all([move(page,mobile,direction),trace]);
      }
    }
    await page.waitForTimeout(350);
    assert.deepEqual([(await state(page)).x,(await state(page)).y],[4,7],'Walk around the farmhouse and return');
    assert(samples.some(s=>s.texture.endsWith('-0.png'))&&samples.some(s=>s.texture.endsWith('-2.png')),'Both original contact poses appear during real movement');
    const settled=await scene(page);await page.waitForTimeout(300);const stopped=await scene(page);
    assert.equal(settled.x,stopped.x);assert.equal(settled.y,stopped.y);
    await move(page,mobile,'up');await interact(page,mobile);
    await page.locator('[data-current-scene="interior"]').waitFor();await page.waitForTimeout(550);
    for(let pageIndex=0;pageIndex<4&&(await state(page)).dialogue==='true';pageIndex++){await interact(page,mobile);await page.waitForTimeout(110);}
    assert.equal((await state(page)).dialogue,'false','Finish the entry dialogue before moving to the exit');
    await move(page,mobile,'down');await interact(page,mobile);
    await page.locator('[data-current-scene="outside"]').waitFor();await page.waitForTimeout(550);
    assert.deepEqual([(await state(page)).x,(await state(page)).y],[4,7],'Exit restores the original logical position');
    if(mobile){await page.setViewportSize({width:390,height:844});await page.waitForTimeout(150);await page.setViewportSize(viewport);await page.waitForTimeout(250);assert.equal((await state(page)).frontage,'active');}
    await page.screenshot({path:`${out}/${name}-returned.png`});
    const video=page.video();await context.close();
    reports.push({name,passed:true,moves:39,wall:true,entryExit:true,rotation:mobile,samples,video:await video.path()});
  }
  const context=await browser.newContext({viewport:{width:1440,height:900}}),page=await context.newPage();
  await page.goto('http://127.0.0.1:4193/?village=frontage&renderer=dom',{waitUntil:'networkidle'});
  await page.getByRole('button',{name:'NEW GAME',exact:true}).click();
  await page.locator('.farmhouse-entrance-ground').waitFor();await page.waitForTimeout(400);
  const dom=await page.locator('.entity-farmhouse > .generated-sprite').evaluate(el=>({translate:getComputedStyle(el).translate,src:el.getAttribute('src')}));
  assert.equal(dom.translate,'16px');assert(dom.src.endsWith('/buildings/farmhouse.png'));
  await page.screenshot({path:`${out}/dom-frontage.png`});await context.close();reports.push({name:'dom',passed:true});
  assert.deepEqual(errors,[]);
}finally{await browser.close();writeFileSync(`${out}/browser-results.json`,JSON.stringify({date:new Date().toISOString(),reports,errors},null,2));}
console.log(JSON.stringify(reports.map(({samples,...report})=>({...report,samples:samples?.length})),null,2));
