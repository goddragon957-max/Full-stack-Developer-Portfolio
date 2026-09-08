import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE_PATH).href);
const browser=await chromium.launch({channel:'msedge',headless:true});
const out='.omx/state/code-village/comparison';mkdirSync(out,{recursive:true});
const errors=[],reports=[];
try {
  for(const [name,query,mobile] of [['original','',false],['code','?village=code',false],['dom','?village=code&renderer=dom',false],['mobile','?village=code',true]]) {
    const context=await browser.newContext({viewport:mobile?{width:844,height:390}:{width:1440,height:900},hasTouch:mobile,isMobile:mobile});
    const page=await context.newPage();
    page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(['error','warning'].includes(m.type()))errors.push(m.text())});
    await page.goto('http://127.0.0.1:4193/'+query,{waitUntil:'networkidle'});
    const intro=await page.locator('.intro-screen').evaluate(el=>({background:getComputedStyle(el).backgroundImage,visible:el.getBoundingClientRect().height>0}));
    assert(intro.visible);
    if(mobile)await page.getByRole('button',{name:'NEW GAME',exact:true}).tap();else await page.getByRole('button',{name:'NEW GAME',exact:true}).click();
    if(name!=='dom')await page.locator('[data-phaser-status=ready]').waitFor();
    await page.waitForTimeout(500);
    const state=await page.locator('[data-ui-pass]').evaluate(el=>({x:el.dataset.playerX,y:el.dataset.playerY,mode:el.dataset.villageArt}));
    assert.equal(state.x,'2');assert.equal(state.y,'7');assert.equal(state.mode,name==='original'?'original':'code');
    if(name==='dom') {
      const images=await page.locator('.outside-world img').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('src')));
      assert(images.length>15&&images.every(src=>src.startsWith('data:image/png;')),'Every DOM world sprite must come from code-generated cache');
      const house=await page.locator('.entity-farmhouse .generated-sprite').boundingBox();
      const box=await page.locator('.entity-farmhouse').boundingBox();
      assert(Math.abs(house.width-box.width)<1&&Math.abs(house.height-box.height)<1,'DOM buildings must fill the same world footprint');
      reports.push({name,...state,generatedImages:images.length,intro});
    } else {
      const scene=await page.locator('[data-phaser-host]').evaluate(host=>{
        const key=Object.keys(host).find(k=>k.startsWith('__reactFiber$'));
        for(let f=host[key];f;f=f.return)for(let h=f.memoizedState;h;h=h.next){const g=h.memoizedState?.current;if(!g?.scene?.getScene||!g.canvas)continue;const s=g.scene.getScene('WorldScene');return {images:s.children.getChildren().filter(o=>o.type==='Image').map(o=>({id:o.name,key:o.texture.key})),camera:{...g.canvas.dataset}};}
      });
      assert(scene.images.length>15);
      assert(scene.images.every(image=>image.key.includes('code-village:')===(name!=='original')),'Renderer must not mix original PNG world sprites into code mode');
      reports.push({name,...state,...scene,intro});
    }
    await page.screenshot({path:`${out}/${name}.png`});
    await context.close();
  }
  assert.equal(reports[0].intro.background,reports[1].intro.background,'Intro artwork must remain unchanged');
  assert.deepEqual(errors,[]);
} finally {await browser.close();writeFileSync(`${out}/results.json`,JSON.stringify({date:new Date().toISOString(),reports,errors},null,2));}
console.log('Original/code/DOM/mobile comparison passed: same player position, generated world-only textures, preserved intro and no errors');
