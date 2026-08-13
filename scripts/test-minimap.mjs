import { readFileSync } from 'node:fs';
import ts from 'typescript';

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const source = readFileSync('src/game/minimap.ts', 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.ES2022,
    target: ts.ScriptTarget.ES2022,
  },
  fileName: 'minimap.ts',
}).outputText;

const minimap = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString('base64')}`);

const regionIds = ['farm-village', 'river-coast'];

assert(minimap.MINIMAP_WIDTH === 32, 'Minimap helpers must assume a 32-cell outdoor width');
assert(minimap.MINIMAP_HEIGHT === 22, 'Minimap helpers must assume a 22-cell outdoor height');
assert(minimap.DEFAULT_REVEAL_RADIUS === 2, 'Minimap helpers must export the default reveal radius');
assert(minimap.toMinimapCellId(3, 4) === '3:4', 'Cell ids must use a stable x:y format');

const normalized = minimap.normalizeExploredCellsByRegion({
  'farm-village': ['1:1', '1,1', { x: 2, y: 3 }, { x: -1, y: 3 }, '40:2'],
  'river-coast': { '4:4': true, '4,4': 1, '1:99': true },
  ignored: ['5:5'],
}, { regionIds });

assert(Array.isArray(normalized['farm-village']), 'Normalization must always produce region arrays');
assert(normalized['farm-village'].length === 2, 'Normalization must dedupe and drop out-of-bounds cells');
assert(normalized['farm-village'][0] === '1:1' && normalized['farm-village'][1] === '2:3', 'Normalization must preserve stable sorted ids');
assert(normalized['river-coast'].length === 1 && normalized['river-coast'][0] === '4:4', 'Normalization must accept legacy object-key storage');

const revealedSquare = minimap.getCellsInRevealRadius({ x: 0, y: 0 }, 1, { metric: 'square' });
assert(
  JSON.stringify(revealedSquare) === JSON.stringify([
    { x: 0, y: 0 }, { x: 1, y: 0 },
    { x: 0, y: 1 }, { x: 1, y: 1 },
  ]),
  'Reveal radius must stay within bounds at map corners',
);

const revealedDiamond = minimap.getCellsInRevealRadius({ x: 5, y: 5 }, 1);
assert(revealedDiamond.length === 5, 'Default reveal metric must cover a center tile plus four cardinal neighbors');

const merged = minimap.revealExploredCellsByRegion(normalized, 'farm-village', { x: 5, y: 5 }, { radius: 1 });
assert(merged['farm-village'].includes('5:5') && merged['farm-village'].includes('5:4'), 'Reveal merge must add the radius cells for the active region');
assert(merged['river-coast'][0] === '4:4', 'Reveal merge must not mutate other regions');
assert(minimap.isMinimapCellExplored(merged['farm-village'], { x: 5, y: 4 }), 'Explored lookup must accept point objects');
assert(!minimap.isMinimapCellExplored(merged['farm-village'], { x: 31, y: 21 }), 'Explored lookup must reject unknown cells');

assert(minimap.classifyPlayerMarkerDirection('left') === 'player-left', 'Facing left must classify to the left-facing player marker');
assert(minimap.classifyPlayerMarkerDirection('up') === 'player-up', 'Facing up must classify to the up-facing player marker');

assert(minimap.classifyMinimapTile({ blocked: true, water: false }) === 'blocked', 'Blocked terrain must classify as blocked');
assert(minimap.classifyMinimapTile({ blocked: false, water: true }) === 'water', 'Water terrain must classify as water');
assert(minimap.classifyMinimapTile({ blocked: false, water: false }) === 'ground', 'Walkable dry terrain must classify as ground');

const visibleExit = minimap.getMinimapMarkerVisibility({
  id: 'exit-west',
  kind: 'exit',
  x: 0,
  y: 8,
});
assert(visibleExit === 'visible', 'Exit markers must stay visible even before local exploration');

const hiddenResource = minimap.getMinimapMarkerVisibility({
  id: 'mine-copper',
  kind: 'resource',
  x: 15,
  y: 13,
}, merged['farm-village']);
assert(hiddenResource === 'hidden', 'Resources must stay hidden until the local cell is explored');

const visibleResource = minimap.getMinimapMarkerVisibility({
  id: 'farm-herb',
  kind: 'resource',
  x: 5,
  y: 5,
}, merged['farm-village']);
assert(visibleResource === 'visible', 'Resources must appear once their cell is explored');

const hiddenConsumed = minimap.getMinimapMarkerVisibility({
  id: 'farm-herb',
  kind: 'resource',
  x: 5,
  y: 5,
  consumed: true,
}, merged['farm-village']);
assert(hiddenConsumed === 'hidden', 'Consumed markers must disappear from the local map');

const storyMarkers = minimap.getVisibleMinimapMarkers([
  { id: 'story', kind: 'story', x: 12, y: 8 },
  { id: 'trail', kind: 'trail', x: 20, y: 10 },
  { id: 'ore', kind: 'resource', x: 5, y: 5 },
], merged['farm-village']);
assert(storyMarkers.length === 2, 'Visible marker filtering must keep structural markers and explored resources only');
assert(storyMarkers.some((marker) => marker.id === 'story'), 'Story markers must survive visibility filtering');
assert(storyMarkers.some((marker) => marker.id === 'ore'), 'Explored resources must survive visibility filtering');

console.log('minimap test passed: normalization, reveal radius, direction markers, tile semantics, marker visibility');
