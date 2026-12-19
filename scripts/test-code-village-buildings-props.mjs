import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const root = new URL('../src/game/codeVillage/', import.meta.url);
const asModule = source => `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;
function compile(file) {
  return ts.transpileModule(readFileSync(new URL(file, root), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 },
    fileName: file,
  }).outputText;
}

const artUrl = asModule(compile('art.ts'));
const { P, Painter, ART_SCALE } = await import(artUrl);
async function load(file) {
  return import(asModule(compile(file).replace(/from ['"]\.\/art['"]/g, `from '${artUrl}'`)));
}
const { createBuildingArt } = await load('buildings.ts');
const { createPropArt, getVillageFenceJoint } = await load('props.ts');
const palette = new Set(Object.values(P));
let current = '';

// Validate attempted geometry BEFORE Painter.rect can silently clip it away.
const originalRect = Painter.prototype.rect;
Painter.prototype.rect = function (x, y, w, h, color, alpha = 1) {
  assert([x, y, w, h, color, alpha].every(Number.isFinite), `${current}: finite commands`);
  assert(w >= 0 && h >= 0, `${current}: nonnegative requested size`);
  const left = Math.round(x), top = Math.round(y);
  const right = Math.round(x + w), bottom = Math.round(y + h);
  if (right > left && bottom > top) {
    assert(left >= 0 && top >= 0 && right <= this.width && bottom <= this.height,
      `${current}: clipped command ${JSON.stringify([x, y, w, h])}`);
  }
  return originalRect.call(this, x, y, w, h, color, alpha);
};

const buildings = {
  farmhouse: [64, 64], barn: [64, 64], shop: [64, 51],
  'hana-cottage': [64, 64], 'jun-cottage': [64, 64], 'market-stall': [64, 64],
};
const props = {
  mailbox: [16, 24], board: [32, 32], 'shipping-box': [32, 32], 'old-bell': [32, 32],
  'travel-sign': [16, 16], 'fence-horizontal': [16, 16], 'fence-vertical': [16, 16],
  'ranch-gate': [16, 16], bed: [32, 48], counter: [32, 32], shelf: [32, 32],
  'iso-post': [3, 9], 'iso-rail-east': [16, 17], 'iso-rail-south': [16, 17], 'iso-gate': [16, 21],
  table: [32, 32], hearth: [24, 32], stove: [24, 32], chest: [24, 24],
  crate: [24, 24], flowers: [16, 16],
};

function raster(art) {
  const cells = Array(art.width * art.height).fill(null);
  for (const [x, y, w, h, color, alpha] of art.rects) {
    for (let py = y; py < y + h; py++) {
      for (let px = x; px < x + w; px++) cells[py * art.width + px] = { color, alpha };
    }
  }
  return cells;
}

const signatures = new Set();
const samples = new Map();
try {
  assert.equal(ART_SCALE, 2, 'One art pixel must remain two world pixels');
  for (const [factory, kinds] of [[createBuildingArt, buildings], [createPropArt, props]]) {
    for (const [kind, dimensions] of Object.entries(kinds)) {
      current = kind;
      const art = factory(kind);
      assert.deepEqual([art.width, art.height], dimensions, `${kind}: native size`);
      assert(art.rects.length > 0, `${kind}: nonempty artwork`);
      assert.deepEqual(art, factory(kind), `${kind}: deterministic geometry`);
      for (const [x, y, w, h, color, alpha] of art.rects) {
        assert([x, y, w, h].every(Number.isInteger), `${kind}: integer art pixels`);
        assert(w > 0 && h > 0, `${kind}: positive emitted size`);
        assert(x >= 0 && y >= 0 && x + w <= art.width && y + h <= art.height, `${kind}: emitted bounds`);
        assert(palette.has(color), `${kind}: shared palette only`);
        assert(alpha > 0 && alpha <= 1, `${kind}: valid opacity`);
        if (alpha < 1) assert([P.ink, P.inkSoft, P.leafDark].includes(color), `${kind}: partial alpha only for shadows`);
      }
      const cells = raster(art);
      const corners = [0, art.width - 1, (art.height - 1) * art.width, cells.length - 1];
      for (const corner of corners) assert.equal(cells[corner], null, `${kind}: transparent corners`);
      const signature = JSON.stringify(cells);
      assert(!signatures.has(signature), `${kind}: distinct artwork, never another kind's fallback`);
      signatures.add(signature);
      samples.set(kind, { art, cells });

      if (Object.hasOwn(buildings, kind)) {
        for (const x of [31, 32]) {
          assert.deepEqual(cells[(art.height - 2) * art.width + x], { color: P.stoneDark, alpha: 1 },
            `${kind}: centered threshold on the building's southern edge`);
        }
        assert(cells.slice(-art.width).every(cell => cell === null), `${kind}: clear row below footprint`);
      }

      // A consumer may edit its own command array without changing subsequent calls.
      const expected = factory(kind);
      art.rects.length = 0;
      assert.deepEqual(factory(kind), expected, `${kind}: no shared mutable command cache`);
      console.log(`${kind}: ${dimensions.join('x')} / ${expected.rects.length} rects`);
    }
  }
  const emptyMarket = samples.get('market-stall').cells;
  for (const [kind, roofColor] of Object.entries({
    farmhouse: P.blue, shop: P.plum, barn: P.red, 'hana-cottage': P.gold, 'jun-cottage': P.roof,
  })) {
    const roofPixels = samples.get(kind).cells.slice(0, 28 * 64);
    assert(roofPixels.filter(pixel => pixel?.color === roofColor).length > 40, `${kind}: distinctive roof color`);
  }
  const stock = ['potato','strawberry','carrot','tomato','corn','pumpkin'];
  const stockedPixels = new Set(stock.map(crop => JSON.stringify(raster(createBuildingArt('market-stall',[crop,crop,crop])))));
  assert.equal(stockedPixels.size, stock.length, 'All six delivered crops remain distinguishable under the awning');
  for (const [index, crop] of stock.slice(0, 3).entries()) {
    const onlySlot = Array(3).fill('');
    onlySlot[index] = crop;
    const filled = raster(createBuildingArt('market-stall',onlySlot));
    const slotX = 17 + index * 15, slotY = 44;
    const changed = filled.filter((pixel, pos) => {
      const x = pos % 64, y = Math.floor(pos / 64);
      if (pixel?.color === emptyMarket[pos]?.color) return false;
      assert(Math.abs(x - slotX) <= 7 && Math.abs(y - slotY) <= 7, 'Delivery must only paint its assigned basket');
      return true;
    });
    assert(changed.length >= 10, `Market slot ${index + 1} visibly fills at its counter position`);
  }
  const blooms = samples.get('flowers').cells;
  for (const color of [P.creamLight, P.redLight, P.goldLight, P.leafDark]) {
    assert(blooms.some(cell => cell?.color === color), 'Flowers retain petals and green stems after layering');
  }
  assert(samples.get('mailbox').cells.some(pixel => pixel?.color === P.red), 'The first-request landmark is red');

  // A compatible neighbor's edge must be pixel-identical, including on corners and gates.
  const ports = [[0,-1], [1,0], [0,1], [-1,0]];
  const edges = [];
  for (const isGate of [false, true]) {
    for (let mask = 0; mask < 16; mask++) {
      const pieces = ports.flatMap(([x, y], side) => mask & (1 << side) ? [{x, y}] : []);
      const key = getVillageFenceJoint(pieces, 0, 0, isGate);
      const currentMask = isGate && mask === 0 ? 10 : mask;
      const cells = raster(createPropArt(key));
      const sides = [[], [], [], []];
      for (let i = 0; i < 16; i++) {
        for (const [side, index] of [i, 16*i+15, 240+i, 16*i].entries()) sides[side].push(cells[index]);
      }
      for (const [side, pixels] of sides.entries()) {
        assert.equal(pixels.some(pixel => pixel?.alpha === 1), !!(currentMask & (1 << side)), `${key} endpoints`);
      }
      edges.push({mask: currentMask, sides});
    }
  }
  for (const a of edges) {
    for (const b of edges) {
      for (const [side, opposite] of [[1,3],[2,0]]) {
        if (!!(a.mask & (1 << side)) === !!(b.mask & (1 << opposite))) {
          assert.deepEqual(a.sides[side], b.sides[opposite], 'Matching fence edges join continuously');
        }
      }
    }
  }
  for (const bad of ['', 'not-a-kind', 'constructor', '__proto__']) {
    assert.throws(() => createBuildingArt(bad), RangeError, 'Unknown buildings fail explicitly');
    assert.throws(() => createPropArt(bad), RangeError, 'Unknown props never silently turn into crates');
  }
} finally {
  Painter.prototype.rect = originalRect;
}

console.log('PASS: native art dimensions, south-facing thresholds, roof palettes, six market crops and seamless fence/gate connections.');

const catalogUrl = asModule(compile('../animationCatalog.ts'));
const { getIllustratedMarketSprites } = await import(asModule(
  compile('../illustratedMarket.ts').replace("from './animationCatalog'", `from '${catalogUrl}'`),
));
const footprint = {id: 'entity-market', x: 640, y: 96, width: 128, height: 128, depth: 80};
const empty = getIllustratedMarketSprites(footprint, []);
const [base, crate, front] = empty;
assert.equal(base.id, footprint.id);
assert.equal(base.y + base.height, footprint.y + footprint.height);
assert.equal(base.width / base.height, 4 / 3);
assert.equal(base.asset, '/assets/market/empty-stall.png');
assert.equal(crate.asset, '/assets/market/produce-crate.png');
assert.equal(front.asset, '/assets/market/produce-crate-front.png');
assert.deepEqual(getIllustratedMarketSprites(footprint, ['corn']), empty);
assert.deepEqual(getIllustratedMarketSprites(footprint, Array(4).fill('potato')), empty);
for (const layer of empty) {
  const png = readFileSync(new URL(`../public${layer.asset}`, import.meta.url));
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [layer.width, layer.height]);
}
for (const crops of [['potato', 'potato', 'potato'], ['corn', 'corn', 'potato'], ['tomato', 'strawberry', 'carrot'], ['pumpkin', 'pumpkin', 'pumpkin']]) {
  const result = getIllustratedMarketSprites(footprint, crops);
  assert.deepEqual([result[0], result[1], result.at(-1)], empty, 'The stall and both crate layers stay in place after delivery');
  const display = result.slice(2, -1);
  assert.equal(display.length, 3);
  if (crops[2] === 'potato') {
    assert.deepEqual(getIllustratedMarketSprites(footprint, crops.slice(0, 2)),
      [base, crate, display[0], display[1], front], 'Taking the front potato leaves both back crops and the rail in place');
  }
  display.forEach((sprite, i) => {
    assert.equal(sprite.id, `market-display-${i + 1}`);
    const expectedName = crops[i] === 'potato' ? `crate-potato-${i + 1}` : crops[i];
    assert.equal(sprite.asset.split('/').pop(), `${expectedName}.png`);
    const png = readFileSync(new URL(`../public${sprite.asset}`, import.meta.url));
    if (crops[i] === 'potato') assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [crate.width, crate.height]);
    assert(sprite.x >= crate.x && sprite.x + sprite.width <= crate.x + crate.width);
    assert(sprite.y >= crate.y && sprite.y + sprite.height <= crate.y + crate.height);
    assert(sprite.depth > (display[i - 1] ?? crate).depth && sprite.depth < front.depth);
  });
}
console.log('PASS: the original stall displays three delivered crops, then two after a potato is taken.');

const { getLateMarketSprites, getMilkCartSprites, getMilkCartStop, getMilkRun, MILK_RUN_END_MS, MILK_RUN_TICK_MS } = await import(asModule(compile('../lateMarketVisuals.ts')));
const [unreadSign] = getLateMarketSprites(footprint, 'sign');
assert.match(unreadSign.asset, /sign-front\.png$/);
assert.deepEqual(getLateMarketSprites(footprint, 'turned'), [
  { ...unreadSign, asset: '/assets/market/sign-back.png' },
], 'The inspected sign keeps its hoof showing before Jun arrives with the churn');
assert.equal(getMilkCartStop('dawn'), 'barn');
assert.equal(getMilkCartStop('day', '07:59'), 'barn');
assert.equal(getMilkCartStop('day'), 'market');
assert.equal(getMilkCartStop('sunset'), 'barn');
assert.equal(getMilkCartStop('night'), 'barn');
const cartLayers = getMilkCartSprites(footprint);
assert.deepEqual(cartLayers.map(sprite => sprite.id), ['jun-cart-churn', 'jun-milk-cart']);
assert(cartLayers[0].depth < cartLayers[1].depth, 'Jun loads the churn behind the cart side');
const oldDisplay = getLateMarketSprites(footprint, 'complete');
assert.deepEqual(oldDisplay.map(sprite => sprite.id), ['late-market-sign', 'late-market-milk-churn']);
assert.deepEqual(getLateMarketSprites(footprint, 'complete', 'market'), [oldDisplay[0], ...cartLayers]);
assert.deepEqual(getLateMarketSprites(footprint, 'complete', 'barn'), [oldDisplay[0]],
  'When Jun parks at the barn the market must not show a duplicate churn');
assert.deepEqual(getLateMarketSprites(footprint, 'complete', 'road'), [oldDisplay[0]]);
assert.equal(getMilkRun(-1), null);
assert.equal(getMilkRun(MILK_RUN_END_MS), null);
const start = getMilkRun(0);
assert(start.jun.x >= 10 && start.jun.x < 11, 'start just past the hay beside the barn');
assert.equal(start.jun.moving, false);
assert(getMilkRun(4100).sprites[0].y < getMilkRun(4900).sprites[0].y, 'lift the milk can over the wooden rail');
let previousJun = start.jun;
let previousCart = start.sprites[1];
const directions = new Set();
for (let ms = 0; ms < MILK_RUN_END_MS; ms += MILK_RUN_TICK_MS) {
  const {jun, sprites} = getMilkRun(ms);
  const [milk, cart] = sprites;
  assert.deepEqual(sprites.map(item => item.id), ['jun-cart-churn', 'jun-milk-cart']);
  assert(Math.hypot(jun.x - previousJun.x, jun.y - previousJun.y) < 0.36, 'no teleporting across the lane');
  assert(Math.hypot(cart.x + cart.width/2 - previousCart.x - previousCart.width/2,
    cart.y + cart.height - previousCart.y - previousCart.height) < 18, 'wheels should follow the bend without jumping a tile');
  previousCart = cart;
  assert(Math.hypot(cart.x + cart.width/2 - (jun.x + .5)*32, cart.y + cart.height - (jun.y + 2)*32) < 40);
  assert.equal(milk.alpha === 0, cart.asset.endsWith('milk-cart-north.png'));
  directions.add(jun.facing);
  previousJun = jun;
}
assert.deepEqual([...directions].sort(), ['left','right','up']);
assert(Math.hypot(previousJun.x - 24, previousJun.y - 5) < 0.36);
