import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import ts from 'typescript';

function loadTs(path, stubs = {}) {
  let src = readFileSync(path, 'utf8');
  for (const [key, replacement] of Object.entries(stubs)) {
    src = src.replace(new RegExp(`import[^;]*from\\s+['"]${key}['"];?\\r?\\n?`, 'gm'), `${replacement}\n`);
  }
  const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const mod = { exports: {} };
  const fn = new Function('module', 'exports', 'require', js);
  fn(mod, mod.exports, () => ({}));
  return mod.exports;
}

const chronicle = loadTs('src/game/chronicleStory.ts', {});
const frontier = loadTs('src/game/frontierExpansion.ts', {
  './chronicleStory': 'const getChronicleJobBonusLine = () => "";',
});
const interiors = loadTs('src/game/expandedInteriors.ts', {});

function bfs(w, h, blockedFn, start) {
  const seen = new Set([`${start.x},${start.y}`]);
  const q = [{ x: start.x, y: start.y }];
  while (q.length > 0) {
    const cur = q.shift();
    for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      const k = `${nx},${ny}`;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h || seen.has(k) || blockedFn(nx, ny)) continue;
      seen.add(k);
      q.push({ x: nx, y: ny });
    }
  }
  return seen;
}

const frontierStarts = {
  'sunlit-orchard': { x: 1, y: 10 },
  'lantern-hotsprings': { x: 1, y: 10 },
  'starfall-summit': { x: 15, y: 19 },
};

const reachTargets = {
  'sunlit-orchard': [{ x: 30, y: 10 }, { x: 15, y: 1 }, { x: 9, y: 9 }, { x: 15, y: 11 }],
  'lantern-hotsprings': [{ x: 10, y: 10 }, { x: 15, y: 15 }, { x: 22, y: 7 }, { x: 9, y: 7 }],
  'starfall-summit': [{ x: 15, y: 9 }, { x: 15, y: 12 }, { x: 7, y: 11 }, { x: 24, y: 11 }],
};

for (const region of frontier.FRONTIER_REGION_IDS) {
  const start = frontierStarts[region];
  if (frontier.isFrontierBlocked(region, start.x, start.y)) throw new Error(`${region} start blocked`);
  const seen = bfs(32, 22, (x, y) => frontier.isFrontierBlocked(region, x, y), start);
  for (const t of reachTargets[region]) {
    if (!seen.has(`${t.x},${t.y}`)) throw new Error(`${region} target (${t.x},${t.y}) NOT reachable from (${start.x},${start.y})!`);
  }
  for (const npc of frontier.getFrontierNpcsForRegion(region)) {
    for (const [phase, r] of Object.entries(npc.patrol)) {
      for (const pt of [r.start, r.end]) {
        if (frontier.isFrontierBlocked(region, pt.x, pt.y)) throw new Error(`NPC ${npc.id} ${phase} (${pt.x},${pt.y}) blocked!`);
        if (!seen.has(`${pt.x},${pt.y}`)) throw new Error(`NPC ${npc.id} ${phase} (${pt.x},${pt.y}) unreachable!`);
      }
    }
  }
  console.log(`BFS OK ${region}: ${seen.size} walkable tiles, targets & NPCs reachable`);
}

for (const id of interiors.EXPANDED_INTERIOR_IDS) {
  const info = interiors.EXPANDED_INTERIOR_INFO[id];
  const seen = bfs(24, 16, (x, y) => interiors.isExpandedInteriorBlocked(id, x, y), info.entry);
  if (!seen.has(`${info.actor.x},${info.actor.y}`)) throw new Error(`${id} actor (${info.actor.x},${info.actor.y}) unreachable`);
  for (const item of info.interactions) {
    let minD = 99;
    for (const cell of seen) {
      const [cx, cy] = cell.split(',').map(Number);
      const tx = Math.max(item.x, Math.min(cx, item.x + item.w - 1));
      const ty = Math.max(item.y, Math.min(cy, item.y + item.h - 1));
      const d = Math.hypot(cx - tx, cy - ty);
      if (d < minD) minD = d;
    }
    if (minD > item.range) throw new Error(`${id} station ${item.id} unreachable within range ${item.range} (minDist=${minD})`);
  }
  console.log(`BFS OK interior ${id}: ${seen.size} walkable tiles, all ${info.interactions.length} stations & ${info.actor.id} reachable`);
}
