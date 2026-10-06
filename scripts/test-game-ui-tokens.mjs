import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Complement @shadcn/lint: its class/JSX checks do not inspect plain CSS.
function rawColors(css) {
  return css.replace(/\/\*[\s\S]*?\*\//g, '').match(/#[\da-f]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab|color)\s*\(/gi) ?? [];
}
assert.equal(rawColors('.x { color: #ff00ff; background: rgb(1 2 3); }').length, 2);
assert.equal(rawColors('.x { color: var(--foreground); width: 32px; }').length, 0);
const css = readFileSync('src/game-ui.css', 'utf8');
assert.deepEqual(rawColors(css), [], 'New game chrome must get colors from shared semantic tokens');
assert(!css.includes('!important'), 'Do not force theme overrides past product visibility contracts');
assert(!/\.intro-|\.phaser-game-host|\.tile-world/.test(css), 'UI theme must not restyle intro or world artwork');
const game = readFileSync('src/components/MossbellFarmGame.tsx', 'utf8');
assert(game.indexOf('<nav className="inventory-tabs"') < game.indexOf('<section className="quest-tracker"'));
assert(game.indexOf('<div className="inventory-grid"') < game.indexOf('<section className="farm-toolbelt"'));
assert(game.includes('activeInventoryItems.length > 0 ?'), 'Empty categories must not reuse another category detail');
console.log('PASS game UI: semantic CSS colors, world/intro boundary, inventory-first order and empty categories');
