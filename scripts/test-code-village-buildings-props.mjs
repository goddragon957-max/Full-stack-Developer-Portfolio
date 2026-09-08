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
const { createPropArt } = await load('props.ts');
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
        const ground = art.height - 2;
        for (const x of [31, 32]) {
          assert.deepEqual(cells[ground * art.width + x], { color: P.stoneDark, alpha: 1 }, `${kind}: centered threshold at baseline`);
        }
        assert(cells.slice((ground + 1) * art.width).every(cell => cell === null), `${kind}: clear row below threshold`);
      }

      // A consumer may edit its own command array without changing subsequent calls.
      const expected = factory(kind);
      art.rects.length = 0;
      assert.deepEqual(factory(kind), expected, `${kind}: no shared mutable command cache`);
      console.log(`${kind}: ${dimensions.join('x')} / ${expected.rects.length} rects`);
    }
  }
  const blooms = samples.get('flowers').cells;
  for (const color of [P.creamLight, P.redLight, P.goldLight, P.leafDark]) {
    assert(blooms.some(cell => cell?.color === color), 'Flowers retain petals and green stems after layering');
  }
  for (const bad of ['', 'not-a-kind', 'constructor', '__proto__']) {
    assert.throws(() => createBuildingArt(bad), RangeError, 'Unknown buildings fail explicitly');
    assert.throws(() => createPropArt(bad), RangeError, 'Unknown props never silently turn into crates');
  }
} finally {
  Painter.prototype.rect = originalRect;
}

console.log('PASS: 6 buildings + 17 props; dimensions, unclipped geometry, palette, determinism, fresh arrays, ground baselines, flowers.');
