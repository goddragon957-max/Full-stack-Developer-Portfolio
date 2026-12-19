import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const { chromium } = await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE_PATH).href);
const baseline = process.argv.includes('--baseline');
const out = process.env.UI_TEST_OUTPUT ?? `.omx/state/shadcn-game-ui/${baseline ? 'before' : 'after'}`;
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const results = [], errors = [];
const root = '[data-ui-pass="mossbell-farm-game"]';
const read = page => page.locator(root).evaluate(el => ({ ...el.dataset }));
async function inViewport(page, selector) {
  await page.waitForFunction(selector => {
    const b=document.querySelector(selector)?.getBoundingClientRect();
    return b && b.x>=-1 && b.y>=-1 && b.right<=innerWidth+1 && b.bottom<=innerHeight+1;
  },selector,{timeout:3000});
  const b = await page.locator(selector).boundingBox();
  const v = page.viewportSize();
  assert(b && b.x >= -1 && b.y >= -1 && b.x + b.width <= v.width + 1 && b.y + b.height <= v.height + 1, `${selector} must fit ${v.width}x${v.height}: ${JSON.stringify(b)}`);
}
try {
  for (const [name, width, height, touch] of [['desktop',1440,900,false],['mobile',844,390,true],['small',568,256,true],['portrait',390,844,true]]) {
    const context = await browser.newContext({ viewport: {width,height}, hasTouch: touch, isMobile: touch });
    const page = await context.newPage();
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(`${m.text()} ${m.location().url}`); });
    page.on('response', r => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
    const click = async selector => page.locator(selector)[touch ? 'tap' : 'click']();
    const shot = async state => {
      await page.waitForTimeout(240);
      await page.screenshot({ path: `${out}/${name}-${state}.png` });
    };
    try {
      await page.goto('http://127.0.0.1:4194/?village=expanded', {waitUntil:'networkidle'});
      await page.getByRole('button',{name:'NEW GAME',exact:true})[touch?'tap':'click']();
      await page.locator('[data-phaser-status="ready"]').waitFor();
      await shot('world');
      const initial = await read(page);
      assert.equal(initial.dialogueOpen,'false');
      assert.equal(initial.dialogueBarHeight,'0');
      if (!baseline) assert.equal(initial.uiTheme,'mossbell-shadcn');
      await click('.gear-button');
      await inViewport(page,'.settings-window');
      await shot('menu');
      const labels = { map:'지도', calendar:'달력', journal:'일지', audio:'소리', setup:'설정', reset:'초기화' };
      for (const [tab, label] of Object.entries(labels)) {
        await page.locator('.settings-tabs').getByRole('button',{name:baseline ? tab.toUpperCase() : label,exact:true})[touch?'tap':'click']();
        assert.equal(await page.locator('.settings-window').getAttribute('data-active-menu-tab'),tab);
        if (!baseline && ['calendar','audio','journal','reset'].includes(tab)) await shot(`menu-${tab}`);
      }
      await page.keyboard.press('ArrowDown');
      assert.equal((await read(page)).playerY,initial.playerY,'Menu blocks world input');
      await click('.settings-close');
      await click('.mobile-inventory-toggle');
      await inViewport(page,'.inventory-rail');
      await shot('bag');
      if (!baseline) {
        const tabs=await page.locator('.inventory-tabs').boundingBox();
        const slots=await page.locator('.inventory-grid').boundingBox();
        assert(tabs && slots && tabs.y<slots.y && slots.y<height-60,'Inventory categories and actual items must come before secondary summaries');
        assert(await page.locator('.inventory-tabs [data-slot="button"]').count()===4,'Category controls reuse the shared button');
      }
      for (const tab of ['farm','ranch','forage','bag']) {
        await click(`button[data-inventory-tab="${tab}"]`);
        assert.equal(await page.locator(`button[data-inventory-tab="${tab}"]`).getAttribute('aria-selected'),'true');
        if (!baseline && tab==='farm') {
          const tools = page.locator('details.inventory-extra').filter({ has: page.locator('.farm-toolbelt') });
          assert.equal(await tools.getAttribute('open'),'');
          assert.deepEqual(await page.locator('.farm-quality-ledger thead th').allTextContents(), ['작물', '일반', '은별', '금별']);
          await tools.locator('summary').scrollIntoViewIfNeeded();
          await tools.locator('summary')[touch?'tap':'click']();
          assert.equal(await tools.getAttribute('open'),null);
          assert(await page.locator('.farm-quality-ledger').isVisible(), 'Crop counts stay available when tools are closed');
        }
        if (!baseline) {
          const items=page.locator('.inventory-grid button[data-inventory-slot]');
          if (await items.count()===0) {
            assert.equal(await page.locator('.inventory-detail').count(),0,'Empty category must not describe an unrelated item');
            assert.equal(await page.locator('.inventory-empty').count(),1);
          } else {
            const selected=await page.locator('.inventory-grid button[aria-pressed="true"]').getAttribute('data-inventory-slot');
            assert.equal(await page.locator('.inventory-detail').getAttribute('data-inventory-detail'),selected,'Detail belongs to this category and selection');
          }
        }
      }
      await click('.mobile-inventory-close');
      assert.equal(await page.locator('.inventory-rail').getAttribute('inert'),'');
      await click('[data-quick-tool="watering-can"]');
      assert.equal(await page.locator('[data-quick-tool="watering-can"]').getAttribute('aria-pressed'),'true');
      await page.keyboard.press('KeyE');
      assert.equal((await read(page)).dialogueOpen,'true');
      await inViewport(page,'.dialogue-box');
      await shot('dialogue');
      await page.keyboard.press('Escape');
      assert.equal((await read(page)).dialogueOpen,'false');
      assert(!await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),'No horizontal page overflow');
      results.push({name,passed:true});
      console.log(`PASS ${name}: menu tabs, inventory tabs, real controls, quiet play, E dialogue, viewport`);
    } catch(error) { await shot('failure'); results.push({name,passed:false,error:error.message}); throw error; }
    finally { await context.close(); }
  }
  assert.deepEqual(errors,[]);
} finally {
  await browser.close();
  writeFileSync(`${out}/results.json`,JSON.stringify({results,errors},null,2));
}
