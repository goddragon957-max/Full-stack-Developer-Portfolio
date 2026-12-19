import { existsSync, readFileSync } from 'node:fs';
import ts from 'typescript';

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function loadTsModule(path, stubs = {}) {
  let source = readFileSync(path, 'utf8');
  for (const [spec, replacement] of Object.entries(stubs)) {
    source = source.replace(new RegExp(`import[^;]*from\\s+['"]${spec}['"];?\\r?\\n?`, 'gm'), `${replacement}\n`);
  }
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    fileName: path,
  }).outputText;
  const mod = { exports: {} };
  const fn = new Function('module', 'exports', 'require', compiled);
  fn(mod, mod.exports, () => ({}));
  return mod.exports;
}

function pngDims(filePath) {
  const buf = readFileSync(filePath);
  assert(buf.slice(0, 8).toString('hex') === '89504e470d0a1a0a', `${filePath} must be PNG`);
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

const chronicle = loadTsModule('src/game/chronicleStory.ts');
const frontier = loadTsModule('src/game/frontierExpansion.ts', {
  './chronicleStory': `const getChronicleJobBonusLine = (${chronicle.getChronicleJobBonusLine.toString()});`,
});
const interiors = loadTsModule('src/game/expandedInteriors.ts');
const sunmeadow = loadTsModule('src/game/sunmeadowExpansion.ts');

// 1. Verify all 3 new outdoor regions across 4 seasons (1024x704)
assert(frontier.FRONTIER_REGION_IDS.length === 3, 'Must expose 3 Eastern Frontier outdoor regions');
for (const slug of ['sunlit-orchard', 'lantern-hotsprings', 'starfall-summit']) {
  for (const season of ['spring', 'summer', 'autumn', 'winter']) {
    const assetPath = `public/assets/expansion-v2/maps/${slug}-${season}.png`;
    assert(existsSync(assetPath), `Missing seasonal asset: ${assetPath}`);
    const dims = pngDims(assetPath);
    assert(dims.width === 1024 && dims.height === 704, `${assetPath} must be 1024x704, got ${dims.width}x${dims.height}`);
  }
}

// 2. Verify all 4 new interiors (768x512 HD) and walkable doors/stations/actors
assert(interiors.EXPANDED_INTERIOR_IDS.length === 4, 'Must expose 4 expanded interiors');
for (const id of interiors.EXPANDED_INTERIOR_IDS) {
  const info = interiors.EXPANDED_INTERIOR_INFO[id];
  const assetPath = `public${info.mapAsset}`;
  assert(existsSync(assetPath), `Missing interior asset: ${assetPath}`);
  const dims = pngDims(assetPath);
  assert(dims.width === 768 && dims.height === 512, `${assetPath} must be 768x512, got ${dims.width}x${dims.height}`);
  assert(!interiors.isExpandedInteriorBlocked(id, info.entry.x, info.entry.y), `${id} entry must be walkable`);
  assert(info.interactions.some((i) => i.kind === 'exit'), `${id} must have an exit door`);
}

// 3. Verify 3 new NPCs assets (48x64 sprites + 64x64 portraits) & walkable patrols
assert(frontier.FRONTIER_NPCS.length === 3, 'Must define 3 Eastern Frontier NPCs');
for (const npc of frontier.FRONTIER_NPCS) {
  for (const file of ['idle.png', 'walk-0.png', 'walk-1.png', 'portrait.png']) {
    const assetPath = `public${npc.spriteBase}/${file}`;
    assert(existsSync(assetPath), `Missing frontier NPC asset: ${assetPath}`);
    const dims = pngDims(assetPath);
    if (file === 'portrait.png') {
      assert(dims.width === 64 && dims.height === 64, `${assetPath} must be 64x64`);
    } else {
      assert(dims.width === 48 && dims.height === 64, `${assetPath} must be 48x64`);
    }
  }
  for (const [phase, route] of Object.entries(npc.patrol)) {
    for (const pt of [route.start, route.end]) {
      assert(!frontier.isFrontierBlocked(npc.region, pt.x, pt.y), `${npc.id} ${phase} (${pt.x},${pt.y}) blocked`);
    }
  }
}

// 4. Verify gateways symmetrically & cleanly connect Sunmeadow Plaza <-> Orchard <-> Hot Springs / Summit
assert(!sunmeadow.isSunmeadowBlocked(30, 10), 'Sunmeadow Plaza east bridge step (30,10) must be walkable');
const g1 = frontier.getExpansionGateway('sunmeadow-plaza', 30, 10, 'right');
assert(g1?.to === 'sunlit-orchard' && !frontier.isFrontierBlocked('sunlit-orchard', g1.arrival.x, g1.arrival.y), 'Plaza -> Orchard gateway');
const g2 = frontier.getExpansionGateway('sunlit-orchard', 0, 10, 'left');
assert(g2?.to === 'sunmeadow-plaza' && !sunmeadow.isSunmeadowBlocked(g2.arrival.x, g2.arrival.y), 'Orchard -> Plaza gateway');
const g3 = frontier.getExpansionGateway('sunlit-orchard', 31, 10, 'right');
assert(g3?.to === 'lantern-hotsprings' && !frontier.isFrontierBlocked('lantern-hotsprings', g3.arrival.x, g3.arrival.y), 'Orchard -> Hot Springs gateway');
const g4 = frontier.getExpansionGateway('lantern-hotsprings', 0, 10, 'left');
assert(g4?.to === 'sunlit-orchard' && !frontier.isFrontierBlocked('sunlit-orchard', g4.arrival.x, g4.arrival.y), 'Hot Springs -> Orchard gateway');
const g5 = frontier.getExpansionGateway('sunlit-orchard', 15, 0, 'up');
assert(g5?.to === 'starfall-summit' && !frontier.isFrontierBlocked('starfall-summit', g5.arrival.x, g5.arrival.y), 'Orchard -> Summit gateway');
const g6 = frontier.getExpansionGateway('starfall-summit', 15, 21, 'down');
assert(g6?.to === 'sunlit-orchard' && !frontier.isFrontierBlocked('sunlit-orchard', g6.arrival.x, g6.arrival.y), 'Summit -> Orchard gateway');

// 5. Simulate full 6-chapter Sunmeadow Chronicle flow
let st = chronicle.createInitialChronicleState();
assert(st.chapter === 'guild-awakening' && st.echoes.length === 0 && !st.completed, 'Initial chronicle state check');
st = chronicle.applyChronicleEvent(st, { type: 'visit-interior', interior: 'guild-hall', actionId: 'c1' }).state;
let r = chronicle.applyChronicleEvent(st, { type: 'npc-talk', npc: 'theo', actionId: 'c2' });
st = r.state;
assert(st.chapter === 'plaza-artisans' && r.rewardGold === 50, 'EP 1 complete after Guild Hall + Theo');

const dup = chronicle.applyChronicleEvent(st, { type: 'npc-talk', npc: 'theo', actionId: 'c2' });
assert(!dup.changed, 'Duplicate chronicle actionId must be idempotent');

st = chronicle.applyChronicleEvent(st, { type: 'interact-station', station: 'bakeryOven', actionId: 'c3' }).state;
st = chronicle.applyChronicleEvent(st, { type: 'interact-station', station: 'blacksmithAnvil', actionId: 'c4' }).state;
assert(st.chapter === 'orchard-windmill', 'EP 2 complete after bakery oven + blacksmith anvil');

r = chronicle.applyChronicleEvent(st, { type: 'interact-station', station: 'orchardWindmill', actionId: 'c5' });
st = r.state;
assert(r.echoAwarded === 'wind' && st.chapter === 'hotspring-pulse' && r.cutsceneTitle, 'EP 3 windmill awakens Wind Echo + cutscene');

r = chronicle.applyChronicleEvent(st, { type: 'interact-station', station: 'hotspringShrine', actionId: 'c6' });
st = r.state;
assert(r.echoAwarded === 'spring' && st.chapter === 'summit-stars' && r.cutsceneTitle, 'EP 4 hot spring awakens Spring Echo + cutscene');

st = chronicle.applyChronicleEvent(st, { type: 'visit-interior', interior: 'observatory-dome', actionId: 'c7' }).state;
assert(st.chapter === 'chronicle-finale', 'EP 5 entering dome unlocks Finale');

r = chronicle.applyChronicleEvent(st, { type: 'interact-station', station: 'observatoryTelescope', actionId: 'c8' });
st = r.state;
assert(r.echoAwarded === 'star' && st.completed && st.echoes.length === 3 && st.keepsakes.includes('sky-compass'), 'EP 6 finale completes chronicle & awards sky-compass');

const norm = chronicle.normalizeChronicleState({ progress: { guildVisited: true, theoTalked: true, bakeryBreadReceived: true } });
assert(norm.chapter === 'plaza-artisans' && norm.progress.bakeryBreadReceived, 'Chronicle save migration restores valid chapter');

console.log('PASS: expansion-v2 maps (3 outdoor x 4 seasons, 4 interiors), 3 NPCs, gateways, and 6-chapter Sunmeadow Chronicle verified.');
