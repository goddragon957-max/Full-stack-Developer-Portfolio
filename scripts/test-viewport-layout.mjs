import { readFileSync } from 'node:fs';

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const css = readFileSync('src/styles.css', 'utf8');
const game = readFileSync('src/components/MossbellFarmGame.tsx', 'utf8');
const touchControls = readFileSync('src/components/game/TouchControls.tsx', 'utf8');
const button = readFileSync('src/components/ui/button.tsx', 'utf8');

const dialogueRule = css.match(/\.dialogue-box\s*\{([\s\S]*?)\}/)?.[1] ?? '';
const openDialogueRule = css.match(/\.dialogue-box\.is-open\s*\{([\s\S]*?)\}/)?.[1] ?? '';
const openParagraphRule = css.match(/\.dialogue-box\.is-open p\s*\{([\s\S]*?)\}/)?.[1] ?? '';
const inventoryHeaderTitleRule = css.match(/\.inventory-header strong\s*\{([\s\S]*?)\}/)?.[1] ?? '';
const inventorySummaryRule = css.match(/\.inventory-summary\s*\{([\s\S]*?)\}/)?.[1] ?? '';
const inventoryTabRule = css.match(/\.inventory-tabs button\s*\{([\s\S]*?)\}/)?.[1] ?? '';
const inventoryDetailCopyRule = css.match(/\.inventory-detail p\s*\{([\s\S]*?)\}/)?.[1] ?? '';
const inventoryRailRule = css.match(/\.inventory-rail\s*\{([\s\S]*?)\}/)?.[1] ?? '';
const inventoryRailInnerRule = css.match(/\.inventory-rail-inner\s*\{([\s\S]*?)\}/)?.[1] ?? '';
const gameViewportRule = css.match(/\.game-viewport\s*\{([\s\S]*?)\}/)?.[1] ?? '';
const phaserHostRule = css.match(/\.phaser-game-host\s*\{([\s\S]*?)\}/)?.[1] ?? '';
const mobileInventoryInputRule = css.match(/\.mobile-inventory-toggle,\s*\.mobile-inventory-scrim,\s*\.mobile-inventory-close\s*\{([\s\S]*?)\}/)?.[1] ?? '';
const pickupLayer = Number(css.match(/\.item-pickup-toast\s*\{[^}]*z-index:\s*(\d+)/)?.[1]);
const menuLayer = Number(css.match(/\.settings-window\s*\{[^}]*z-index:\s*(\d+)/)?.[1]);
assert(pickupLayer < menuLayer, 'Transient pickup feedback must not cover menu controls');

assert(/overflow:\s*hidden/.test(dialogueRule), 'Bottom dialogue must not create an internal scrollbar');
assert(/padding:\s*10px/.test(openDialogueRule), 'Open dialogue must use compact viewport-safe padding');
assert(/font-size:\s*12px/.test(openParagraphRule), 'Open dialogue copy must fit the fixed bottom bar');
assert(/line-height:\s*1\.25/.test(openParagraphRule), 'Open dialogue lines must use compact leading');
assert(game.includes('data-scroll-policy="viewport-contained"'), 'Fullscreen game must declare its no-scroll layout policy');
assert(game.includes('function getDialogueBarHeight(viewport: ViewportSize, dialogueOpen: boolean)'), 'Dialogue height must switch between compact and open overlay states');
assert(game.includes('if (!dialogueOpen) return 0;'), 'Closed dialogue must reserve no idle narration strip on desktop or touch');
assert(game.includes('{dialogue && <div'), 'Only explicit dialogue may mount the bottom bar');
assert(!game.includes('is-collapsed'), 'Idle proximity narration must not be rendered');
assert(game.includes('const OPEN_DIALOGUE_HEIGHT = 96;'), 'Paged dialogue must use a compact readable ribbon');
assert(game.includes('const COMPACT_LANDSCAPE_DIALOGUE_HEIGHT = 64;'), 'Touch landscape dialogue must use a 64px focus ribbon');
assert(game.includes('viewport.height <= 420'), '844x390 handheld landscape must use the compact dialogue contract');
assert(game.includes("data-dialogue-height-mode=\"overlay-dynamic\""), 'Runtime diagnostics must identify the overlay dialogue contract');
assert(game.includes("data-camera-mode={fullMapOverview ? 'fixed-overview' : 'follow-player'}"), 'The HUD must identify the overview on regular outdoor maps and the follow camera elsewhere');
assert(game.includes('compactViewport: !fullMapOverview'), 'Regular outdoor maps must select the fit camera on both touch and desktop');
assert(game.includes('const INVENTORY_DRAWER_MAX = 340;'), 'The shared inventory drawer must remain bounded');
assert(game.includes('function getInventoryRailWidth()'), 'The removed desktop rail must have one explicit zero-width contract');
assert(game.includes('const inventoryRailWidth = getInventoryRailWidth();'), 'Game chrome must never reserve a desktop rail');
assert(game.includes('function getGameChromeLayout(viewport: ViewportSize, dialogueOpen: boolean)'), 'Game chrome must be independent of map aspect ratio');
assert(!game.includes('viewport.width - scaledWorldWidth'), 'Unused game width must not be absorbed by the inventory HUD');
assert(!game.includes('viewport.height - scaledWorldHeight'), 'Unused game height must not be absorbed by the dialogue bar');
assert(game.includes('data-inventory-rail-width={inventoryRailWidth}'), 'Runtime diagnostics must expose the responsive inventory width');
assert(game.includes('data-dialogue-bar-height={dialogueBarHeight}'), 'Runtime diagnostics must expose the responsive dialogue height');
assert(game.includes("data-phaser-edge-fit={fullMapOverview ? 'contain' : 'readable-follow'}"), 'The fit policy must expose the entire map on regular outdoor scenes');
assert(game.includes('data-inventory-layout="single-column"'), 'Desktop HUD must remain a single column at every width');
assert(game.includes('data-inventory-mode="overlay-drawer"'), 'Every viewport must use the closed overlay drawer');
assert(game.includes('data-layout-mode="full-screen-world-with-overlay-drawer"'), 'Runtime must expose the world-first layout');
assert(game.includes('data-sidebar-visible="false"'), 'No persistent sidebar may remain');
assert(game.includes('data-hud-contract="world-first-compact"'), 'Runtime must expose the restrained HUD contract');
assert(game.includes('className="game-status-meta"'), 'Objective HUD must expose day, time and GOLD without opening BAG');
assert(css.includes('.farm-game[data-control-layout="desktop"] .mobile-tool-strip'), 'Desktop tools must dock above dialogue instead of floating over the world');
assert(game.includes('data-mobile-inventory-open={mobileInventoryOpen ? \'true\' : \'false\'}'), 'Mobile inventory state must be browser-testable');
assert(game.includes('control="bag"') && button.includes("bag: 'mobile-inventory-toggle'"), 'Mobile must provide an explicit shared inventory drawer button');
assert(game.includes("window.matchMedia('(pointer: coarse)').matches"), 'Wide handheld devices must not be classified from width alone');
assert(game.includes('const isMobileInventory = usesTouchLayout(viewport);'), 'The camera and inventory must use one touch-layout policy');
assert(game.includes("'touch-landscape' : 'touch-portrait' : 'desktop'"), 'The control layout must expose its orientation without changing domain state');
assert(game.includes('inert={!mobileInventoryOpen}'), 'Hidden drawer controls must not retain keyboard or assistive focus');
assert(game.includes('mobileInventoryToggleRef.current?.focus({ preventScroll: true })'), 'Closing a drawer must restore focus before it becomes hidden');
assert(game.includes('getMobileControlsHeight(viewport)'), 'DOM camera and CSS must share the orientation-specific control height');
assert(game.includes('data-orientation-hint="landscape-recommended"'), 'Portrait users must receive an orientation hint');
assert(touchControls.includes("window.addEventListener('resize', stop)"), 'Rotation must release held movement');
assert(touchControls.includes("window.removeEventListener('resize', stop)"), 'Rotation listeners must be cleaned up');
assert(game.includes('className="mobile-inventory-scrim"'), 'Open mobile inventory must block accidental world input');
assert(game.includes('className="inventory-rail-inner"'), 'Expanded right HUD must keep its controls in a bounded inner column');
assert(!game.includes('inventory-rail-status-column'), 'The obsolete wide HUD status column must be removed');
assert(!game.includes('inventory-rail-items-column'), 'The obsolete wide HUD item column must be removed');
assert(!game.includes('inventory-rail-objective-map'), 'The always-visible mini map must move back into the game menu');
assert(/overflow:\s*hidden/.test(inventoryRailRule), 'The outer inventory rail must contain its decorative extension');
assert(/width:\s*var\(--inventory-rail-width\)/.test(inventoryRailRule), 'The inventory rail must occupy only its measured layout column');
assert(/min-width:\s*var\(--inventory-rail-width\)/.test(inventoryRailRule), 'The inventory rail minimum width must match its measured layout column');
assert(/width:\s*100%/.test(inventoryRailInnerRule), 'Expanded inventory content must consume the full adaptive rail width');
assert(!css.includes('--phaser-gutter-cover'), 'Phaser edge alignment must not rely on HUD overdraw variables');
assert(/right:\s*var\(--inventory-rail-width\)/.test(dialogueRule), 'The dialogue bar must end exactly at the inventory edge');
assert(/height:\s*var\(--dialogue-bar-height\)/.test(dialogueRule), 'The dialogue bar must occupy only its measured layout row');
assert(/min-height:\s*var\(--dialogue-bar-height\)/.test(dialogueRule), 'The dialogue bar minimum height must match its measured layout row');
assert(/inset:\s*0 var\(--inventory-rail-width\) 0 0/.test(gameViewportRule), 'Game viewport must reserve only the desktop inventory rail');
assert(!/padding:[^;]*var\(--dialogue-bar-height\)/.test(gameViewportRule), 'Overlay dialogue must not reduce game viewport height');
assert(/inset:\s*0/.test(phaserHostRule), 'Phaser canvas must fill the complete game viewport behind dialogue');
assert(/data-control-layout="touch-landscape"\]\s+\.game-viewport\s*\{[^}]*bottom:\s*0/s.test(css),
  'Touch landscape world must continue behind overlay dialogue and controls');
assert(css.includes('[data-dialogue-open="true"] .touch-directions'),
  'Open mobile dialogue must hide the disabled direction pad');
assert(css.includes('[data-dialogue-open="true"] .mobile-tool-strip'),
  'Open mobile dialogue must hide disabled quick tools');
assert(css.includes('[data-dialogue-open="true"] .mobile-quest-guide'),
  'Open mobile dialogue must hide the destination chip');
assert(css.includes('[data-dialogue-open="true"] .gear-button'),
  'Open mobile dialogue must hide settings');
assert(css.includes('[data-dialogue-open="true"] .mobile-inventory-toggle'),
  'Open mobile dialogue must hide BAG');
assert(css.includes('[data-dialogue-open="true"] .region-nameplate'),
  'Open mobile dialogue must hide the location plaque');
assert(css.includes('[data-dialogue-open="true"] .celebration-banner'),
  'Open mobile dialogue must avoid duplicate completion banners');
assert(css.includes('.farm-game[data-dialogue-open="true"] .mobile-tool-strip'),
  'Desktop dialogue focus must hide the quick-tool dock');
assert(css.includes('.farm-game[data-dialogue-open="true"] .dialogue-box.is-open'),
  'Desktop and mobile dialogue must share one dark HUD material');
assert(game.includes('if (gameplayInputEnabled && showHints && nearby'),
  'Blocked dialogue and transition states must not publish Phaser E hints');
assert(!css.includes('[data-inventory-layout="expanded"]'), 'Expanded two-column HUD CSS must be removed');
assert(css.includes('.mobile-inventory-toggle'), 'Mobile drawer toggle styles are required');
assert(css.includes('.mobile-inventory-scrim'), 'Mobile drawer scrim styles are required');
assert(css.includes('.inventory-rail.is-mobile-open'), 'Mobile inventory must have an explicit open state');
assert(/pointer-events:\s*auto/.test(mobileInventoryInputRule), 'Mobile inventory controls must receive pointer input through the game overlay');
assert(/font-size:\s*21px/.test(inventoryHeaderTitleRule), 'Inventory title must be prominent at desktop size');
assert(/font-size:\s*11px/.test(inventorySummaryRule), 'Inventory summary must remain readable');
assert(/font:[^;]*10px/.test(inventoryTabRule), 'Inventory tabs must use readable 10px labels');
assert(/font-size:\s*12\.5px/.test(inventoryDetailCopyRule), 'Inventory detail copy must use readable body text');

console.log('viewport layout test passed: full-width game world, shared inventory drawer, overlay dialogue, and touch controls');
