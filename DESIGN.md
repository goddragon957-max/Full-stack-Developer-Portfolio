# Mossbell Farm Design

## Product

Mossbell Farm is a game-first cozy farming RPG. The first screen is the playable game, with no landing page, resume view, or site-style content panel.

## World

- Every outdoor region uses a `32x22` logical grid and a `512x352` runtime map.
- Farm Village is the hub for farming, ranching, and resident quests. Its first request takes the player from the mailbox to the seed shop and field, then to the market to fill a single wooden crate with the three delivered crops. The player can turn the stall sign to see its hoof mark, find Jun at the barn, and return for the end of the first market day.
- Whisper Forest, River Coast, and Mine Foothill form a connected exploration loop.
- Visible road approaches trigger region transitions and place the player on a safe arrival tile.
- Mine Foothill keeps its enclosed cliff terraces decorative and non-walkable; saved positions inside blocked terrain recover to the nearest main route.
- Five village buildings use independent `24x16` interiors and return the player to the correct exterior door.
- Farm Village keeps the original six plots and exposes a bounded `5x4` field where FARM MODE can add persistent plots without touching roads or buildings.

## Visual Direction

Farm Village combines seasonal overhead paintings with an editable market street. Each cell in `scripts/market-lane.tiles` selects meadow, clay or paving from `public/assets/village-terrain/market-lane.png`. Running `python scripts/process-gpt-seasons-assets.py --farm-only` bakes the four seasonal maps and their adjoining path edges. Illustrated farmhouses, a seed shop and a red barn face south. Residents, livestock and crops use their authored sprite frames on the same rectangular grid. The `?village=code` preview uses the procedural sprites and interiors.

- Crisp high-detail pixel art with warm saturated colors and soft dark outlines
- Farm Village draws the logical grid on horizontal and vertical axes and sorts upright sprites by their feet. Lighting comes from the upper left.
- Nearest-neighbor scaling and `image-rendering: pixelated`
- Transparent sprites with binary alpha, transparent RGB, and no white matte
- Phaser and the DOM fallback use the same village painting and foreground artwork. The map preview uses the same seasonal ground. Buildings and props keep their own depth and interaction targets.
- The six village entrances meet the dirt lanes through worn ground, small steps or paving and contact shadows registered to the painted building bases.
- The wooded map edges supply their own trees. The three orchard trees on open ground share a seasonal sprite set. Their leaves fade when the farmer walks behind them and their trunks stay visible.
- The noticeboard faces the street just east of the market. At the center of the plaza, the story bell stands on seasonal turf or snow. Both landmarks use their displayed positions for interaction and collision.

## Interface

- The game world remains the primary full-screen surface.
- Desktop and touch viewports use the same closed-by-default BAG overlay drawer. No persistent inventory rail may reduce the playable world.
- Dialogue stays in a bottom bar.
- The gear menu contains MAP, CALENDAR, JOURNAL, AUDIO, SETUP, and RESET.
- MAP uses the same seasonal paintings as the playable land regions for thumbnails and the local position preview.
- CALENDAR shows all four seasons, a deterministic seven-day forecast, festivals, and preferred crops.
- SETUP owns display and time controls; RESET contains only isolated farm, ranch, and fishing data resets.
- The BAG drawer shows GOLD and remains a bounded single column over the world only while open. Commerce remains a compact in-game window.
- The farmhouse shipping box accepts same-day edits and settles an itemized receipt on the next date.
- A compact season and weather strip stays below the village clock; the full seven-day planner lives in the CALENDAR tab.
- Harvest Night and Starlight Festival reuse the Farm Village plaza, dialogue bar, journal, inventory, and celebration layers.
- MAIN STORY lives inside the existing JOURNAL, MAP, CALENDAR, dialogue, and cutscene layers rather than opening a separate page.
- Story destinations are highlighted on both the world map and local preview; short skippable cutscenes never block the right rail.
- Landscape is the primary mobile layout: full-width readable world, left held D-pad, right contextual `E`, six quick tools, and a visible next-destination map button. Portrait is a fallback with a non-blocking rotation hint that disappears while a panel is open.
- Touch controls and inventory use pointer-aware layout policy. A wide coarse-pointer phone gets touch controls, while a narrow mouse-driven desktop keeps keyboard controls.
- Desktop and touch fit the entire current land region inside the available viewport. Movement keeps the map centered. Resizing recalculates its scale and preserves its proportions. Special routes and interiors retain their own camera behavior.
- Short landscape screens keep 44px gameplay targets through a two-row arrow cluster and three-column tools. Dialogue retains its text; duplicate pickup overlays yield to controls and menus.
- Rotation changes layout, never player coordinates, quest progress, saves, or the active renderer. Held input stops on resize, blur, pointer cancellation, and blocking overlays.
- Opening inventory blocks world input; closing it restores focus to BAG and makes the hidden controls inert.
- Selecting the hoe activates FARM MODE: movement toward an empty field cell targets it, and `E` tills a new persistent plot for the existing seed, water, growth, and harvest loop.
- Selecting the fishing rod activates shoreline casting: facing any valid pond, river, or coast water cell exposes one cast target without permanent fishing-zone markers.

## Domain Boundaries

- `src/game/farmLoop.ts`: crops, plots, tools, quality, and farm persistence
- `src/game/villageLife.ts`: NPC schedules, animals, products, and dates
- `src/game/fishingLoop.ts`: shoreline cast targets, water habitats, fish pools, and collection
- `src/game/openWorld.ts`: world graph, collisions, exits, travel, and region persistence
- `src/game/foragingLoop.ts`: forage and mining nodes
- `src/game/interiorWorld.ts`: building-to-interior mapping, room collisions, and interior persistence
- `src/game/audioSystem.ts`: music selection, volume, mute, and crossfade
- `src/game/economySystem.ts`: GOLD, seed and feed stock, prices, purchases, and milestones
- `src/game/shippingLoop.ts`: quality-aware shipment entries, reconciliation, receipts, and inventory deduction
- `src/game/toolProgression.ts`: two-level watering can, fishing rod, and pickaxe upgrades
- `src/game/seasonSystem.ts`: four seven-day seasons, year rollover, crop preferences, and daily demand
- `src/game/weatherSystem.ts`: deterministic daily weather, rain application, and audio mix rules
- `src/game/festivalSystem.ts`: annual festival schedule, plaza interactions, souvenirs, and journal completion
- `src/game/storySystem.ts`: action-gated chapters, seasonal seals, story destinations, dialogue, cutscenes, save migration, and ending rewards
- `src/game/interactionTarget.ts`: facing-first selection within existing entity ranges
- `src/game/questGuide.ts`: one state-derived first-quest instruction and destination for HUD, map, and world marker
- `src/components/game/TouchControls.tsx`: pointer lifecycle and held movement using the shared 170ms cadence
- `src/game/phaser/cameraController.ts`: desktop fit versus readable touch follow camera, without owning player movement

## Constraints

- Preserve existing save keys for backward compatibility.
- Do not add a new runtime dependency for game logic or visuals.
- Do not copy commercial farming RPG or RPG Maker assets.
- Do not expand the outdoor map resolution. Chrome adapts to the viewport; it does not absorb unused map space or alter domain coordinates.
- Seasonal maps preserve the same collision, building, fishing-water, exit, and interaction coordinates as their base region.
- The seasonal ranch enclosure uses a flat, straight-top rectangular GPT gate; the former rounded gate is removed during deterministic map assembly.
- Story progress only advances from actions performed after the relevant chapter starts; existing inventory cannot retroactively complete objectives.
- Story rewards and chapter-completion cutscenes are idempotent across refreshes and repeated interactions.
- Late image completion after a Phaser scene is disposed must not upload textures or emit a stale runtime failure. Active upload failures still reach the existing safe-fallback path.
