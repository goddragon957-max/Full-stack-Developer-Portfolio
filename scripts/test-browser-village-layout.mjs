import assert from 'node:assert/strict';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {findRoute} from '../public/planning/village-layout.mjs';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE_PATH).href);
const plan=JSON.parse(readFileSync('public/planning/village-layout-v1.json','utf8'));
const out='.omx/state/village-expansion-layout';mkdirSync(out,{recursive:true});
const browser=await chromium.launch({channel:'msedge',headless:true}),reports=[],errors=[];
try{
  for(const [name,viewport,mobile] of [['desktop',{width:1440,height:900},false],['landscape',{width:844,height:390},true],['portrait',{width:390,height:844},true]]){
    const context=await browser.newContext({viewport,isMobile:mobile,hasTouch:mobile}),page=await context.newPage();
    page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(['error','warning'].includes(m.type()))errors.push(m.text());});
    await page.goto('http://127.0.0.1:4193/village-layout-preview.html',{waitUntil:'networkidle'});
    await page.locator('#map[data-ready="true"]').waitFor();
    assert(await page.getByText('배치 검토용 · 게임 그래픽 아님',{exact:true}).isVisible());
    const home=plan.buildings.find(b=>b.id==='farmhouse').door;
    for(const id of ['oldBell','workshop','barn','crops']){
      await page.locator('#destination').selectOption(id);
      const target=plan.buildings.find(b=>b.id===id)?.door??plan.destinations.find(d=>d.id===id).point;
      const steps=findRoute(plan,home,target).length-1;
      assert.equal(await page.locator('#map').getAttribute('data-route-steps'),String(steps));
      assert((await page.locator('#distance').innerText()).startsWith(`${steps}칸`));
      assert((await page.locator('.route').getAttribute('points')).split(' ').length===steps+1);
    }
    await page.locator('.building[data-target="hanaCottage"]')[mobile?'tap':'click']();
    assert.equal(await page.locator('#destination').inputValue(),'hanaCottage');
    await page.locator('#show-phase').uncheck();await page.locator('#show-phase').check();
    await page.locator('#destination').selectOption('oldBell');
    const images=await page.locator('#map image').evaluateAll(nodes=>nodes.map(n=>({src:n.getAttribute('href'),width:n.getAttribute('width')})));
    assert.equal(images.length,8);
    const labels=await page.locator('#map text:not(.tick)').evaluateAll(nodes=>nodes.map(n=>{const r=n.getBoundingClientRect();return {text:n.textContent,x:r.x,y:r.y,right:r.right,bottom:r.bottom};}));
    for(let i=0;i<labels.length;i++)for(const b of labels.slice(i+1)){const a=labels[i];assert(!(a.x<b.right&&a.right>b.x&&a.y<b.bottom&&a.bottom>b.y),`Labels overlap: ${a.text} / ${b.text}`);}
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'No document-level horizontal overflow');
    if(mobile){const select=await page.locator('#destination').boundingBox();assert(select.height>=44,'Touch selector stays usable');}
    await page.screenshot({path:`${out}/${name}.png`,fullPage:true});
    reports.push({name,passed:true,routes:4,selectionByMap:true,images:images.length});
    await context.close();
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close();writeFileSync(`${out}/browser-results.json`,JSON.stringify({date:new Date().toISOString(),reports,errors},null,2));}
console.log(JSON.stringify(reports));
