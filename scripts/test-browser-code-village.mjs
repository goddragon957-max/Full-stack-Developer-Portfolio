import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const runtime=process.env.PLAYWRIGHT_MODULE_PATH;
if(!runtime)throw new Error('Set PLAYWRIGHT_MODULE_PATH to installed Playwright');
const {chromium}=await import(pathToFileURL(runtime).href);
const browser=await chromium.launch({channel:'msedge',headless:true});
const base=process.env.MOSSBELL_TEST_URL??'http://127.0.0.1:4193/';
const out='.omx/state/code-village/motion';mkdirSync(out,{recursive:true});
const reports=[],errors=[];

// Read-only view into the existing engine reference; all changes use real input.
async function observe(page,frames=60) {
  return page.locator('[data-phaser-host]').evaluate(async(host,count)=>{
    const fiberKey=Object.keys(host).find(k=>k.startsWith('__reactFiber$'));
    let game;
    for(let f=host[fiberKey];f&&!game;f=f.return)for(let h=f.memoizedState;h;h=h.next){const value=h.memoizedState?.current;if(value?.scene?.getScene&&value.canvas){game=value;break;}}
    if(!game)throw new Error('Phaser reference not found');
    const scene=game.scene.getScene('WorldScene'),samples=[];
    await new Promise(resolve=>{
      function sample(now){
        const image=scene.children.getByName('player'),data=game.canvas.dataset;
        const phase=image.texture.key.match(/actor:player:(up|down|left|right):([\d.]+)/);
        let soleX=null;
        if(phase && (phase[1]==='right'||phase[1]==='left')) {
          const source=image.texture.getSourceImage(),ctx=source.getContext?.('2d');
          if(ctx){const pixels=ctx.getImageData(0,30,source.width,1).data;const xs=[];for(let x=0;x<source.width;x++)if(pixels[x*4+3]>200)xs.push(x+.5);if(xs.length)soleX=image.x+xs.reduce((a,b)=>a+b,0)/xs.length*image.displayWidth/source.width;}
        }
        samples.push({now,x:image.x,y:image.y,w:image.displayWidth,h:image.displayHeight,key:image.texture.key,
          targetX:Number(data.phaserCameraTargetX),targetY:Number(data.phaserCameraTargetY),
          scrollX:Number(data.phaserCameraScrollX),scrollY:Number(data.phaserCameraScrollY),
          stride:scene.strideDistance.get('player')??0,waypoints:scene.spriteTargets.get('player')?.waypoints?.length??0,
          soleX,phase:phase?Number(phase[2]):null});
        if(samples.length>=count)resolve();else requestAnimationFrame(sample);
      }requestAnimationFrame(sample);
    });
    return samples;
  },frames);
}
const root=page=>page.locator('[data-ui-pass]').evaluate(el=>({...el.dataset}));
async function hold(page,mobile,direction,frames=65) {
  let cdp;
  if(mobile){const box=await page.locator(`.touch-pad [data-direction="${direction}"]`).boundingBox();cdp=await page.context().newCDPSession(page);await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:box.x+box.width/2,y:box.y+box.height/2,id:1}]});}
  else await page.keyboard.down({up:'ArrowUp',down:'ArrowDown',left:'ArrowLeft',right:'ArrowRight'}[direction]);
  try{return await observe(page,frames);}finally{if(cdp){await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await cdp.detach();}else await page.keyboard.up({up:'ArrowUp',down:'ArrowDown',left:'ArrowLeft',right:'ArrowRight'}[direction]);}
}
function checkCamera(samples){for(const s of samples){assert(Math.abs(s.targetX-(s.x+s.w/2))<.01,'Camera X must follow displayed feet');assert(Math.abs(s.targetY-(s.y+s.h-8))<.01,'Camera Y must follow displayed feet');}}

try {
  for(const mobile of [false,true]) {
    const name=mobile?'mobile':'desktop';
    const context=await browser.newContext({viewport:mobile?{width:844,height:390}:{width:1440,height:900},hasTouch:mobile,isMobile:mobile});
    const page=await context.newPage();
    page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(['warning','error'].includes(m.type()))errors.push(m.text());});
    await page.goto(base+'?village=code',{waitUntil:'networkidle'});
    if(mobile)await page.getByRole('button',{name:'NEW GAME',exact:true}).tap();else await page.getByRole('button',{name:'NEW GAME',exact:true}).click();
    await page.locator('[data-phaser-status=ready]').waitFor();await observe(page,20);
    const initial=await root(page);await page.screenshot({path:`${out}/${name}-initial.png`});
    const wall=await hold(page,mobile,'up',40),afterWall=await root(page);
    assert.equal(afterWall.playerX,initial.playerX);assert.equal(afterWall.playerY,initial.playerY);
    assert(wall.slice(-20).every(s=>s.key.endsWith(':idle')&&s.waypoints===0),'Blocked feet must settle to idle');
    checkCamera(wall);
    const right=await hold(page,mobile,'right',90);checkCamera(right);
    const resting=await observe(page,45);checkCamera(resting);
    assert(resting.slice(-15).every(s=>s.key.endsWith(':idle')&&s.x===resting.at(-1).x&&s.y===resting.at(-1).y),'Release must finish then stay grounded');
    assert(new Set(right.filter(s=>s.phase!==null).map(s=>s.key)).size>=8,'Real movement must show intermediate gait poses');
    const stanceGroups=new Map();
    for(const s of right){if(s.phase===null||s.soleX===null||s.phase%2>1)continue;const key=Math.floor(s.stride/32)*2+Math.floor(s.phase/2);const group=stanceGroups.get(key)??[];group.push(s.soleX);stanceGroups.set(key,group);}
    const drift=[...stanceGroups.values()].filter(g=>g.length>=2).map(g=>Math.max(...g)-Math.min(...g));
    assert(drift.length>0 && Math.max(...drift)<2.2,'Planted sole should drift less than one art pixel during contact-to-passing');
    await page.screenshot({path:`${out}/${name}-after-walk.png`});
    if(mobile){const before=await root(page);await page.setViewportSize({width:390,height:844});await observe(page,15);const after=await root(page);assert.equal(after.playerX,before.playerX);assert.equal(after.playerY,before.playerY);await page.setViewportSize({width:844,height:390});}
    // Navigate the clear corridor beside the relocated barn using taps, not state injection.
    for(let n=0;n<14 && Number((await root(page)).playerX)!==11;n++) {
      const dir=Number((await root(page)).playerX)<11?'right':'left';
      if(mobile)await page.locator(`.touch-pad [data-direction="${dir}"]`).tap();else await page.keyboard.press(dir==='right'?'ArrowRight':'ArrowLeft');
      await page.waitForTimeout(190);
    }
    const down=await hold(page,mobile,'down',45);const up=await hold(page,mobile,'up',45);
    await observe(page,30);const left=await hold(page,mobile,'left',40);await observe(page,30);
    for(const samples of [down,up,left])checkCamera(samples);
    assert(down.some(s=>s.key.includes(':down:')&&!s.key.endsWith(':idle')),'Down gait missing');
    assert(up.some(s=>s.key.includes(':up:')&&!s.key.endsWith(':idle')),'Up gait missing');
    assert(left.some(s=>s.key.includes(':left:')&&!s.key.endsWith(':idle')),'Left gait missing');
    const trace={wall,right,resting,down,up,left};writeFileSync(`${out}/${name}-trace.json`,JSON.stringify(trace));
    reports.push({name,passed:true,stanceDriftMax:Math.max(...drift),gaitTextures:new Set(right.map(s=>s.key)).size,samples:Object.values(trace).reduce((n,v)=>n+v.length,0)});
    await context.close();console.log(JSON.stringify(reports.at(-1)));
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close();writeFileSync(`${out}/results.json`,JSON.stringify({date:new Date().toISOString(),reports,errors},null,2));}
