# Mossbell Farm Verification

## First village pixel artwork

Run `python scripts/test-ranch-enclosure.py` after editing the default village ground. It checks the four seasonal maps against their master paintings, including village paths, entrance detailing and the edges shared with neighboring regions. For the reusable isometric terrain kit, `python scripts/build-village-ground.py --check` checks the generated maps and 256 compatible tile pairs against the checked-in assets.

Run `node scripts/test-browser-code-village-art.mjs` with the production preview on port 4193 and `PLAYWRIGHT_MODULE_PATH` set. It checks the default illustrated buildings, props, residents and livestock as well as the separate `?village=code` sprite set in Phaser and the DOM fallback. It verifies the four map corners before and after movement, the seasonal minimap thumbnail, the farmhouse footprint and mailbox interaction. The viewport cases include desktop, portrait and touch landscape.

## 2026-09-07 Original Background and Overlap Fix

- All public image assets and seasonal background routes match the approved pre-recolor version. Intro and pixel-art style are unchanged.
- Barn relocated out of the painted forest, shop resized with its original aspect and door baseline, and shipping box moved off Jun's door. Keeper/Jun patrols clear props/fences/water; all 192 phase/tick poses are checked without overlap exceptions.
- Phaser occlusion now follows rendered feet during interpolation. Player cadence is170ms (between140ms and rejected210ms), NPC cadence remains280ms.
- `npm test`, lint/typecheck, build and diff checks pass; the existing Vite chunk-size advisory remains.
- `node scripts/test-browser-playability.mjs --full --village-only`: **22 passed**, zero errors/warnings/request failures. Desktop1440x900:176 moves/68 interactions; touch844x390:175 moves/69 interactions. Covers first quest, three harvests, new barn entry/exit, Jun's cleared door, shipment/rest and save restoration, plus existing lifecycle/rotation controls.
- Latest report: `2026-09-07T07:40:50.411Z`, `.omx/state/playability-v2/playtest-results.json`. Screenshot/log evidence: `.omx/state/village-layout-fix/`.
- This scoped browser pass does not cover the later full-world tour, physical phones or Safari. Details: `docs/village-overlap-fix.md`.

## 2026-09-07 Hana Keyposes

- Hana's horizontal patrol now uses four hand-keyed contact/passing poses in each direction, with original v2 idle on stop. Her existing route, tick timing and logical positions are preserved.
- Eight 48x64 sprites plus provenance manifest: `public/assets/hana-walk-v1/` (18,762 bytes total). Details and rebuild command: `docs/hana-walk-keyposes.md`.
- `npm test`, `npm run lint`, `npm run build`, sprite matte check and `git diff --check`: pass. Build retains the existing chunk-size advisory.
- Focused browser inspection: desktop 1440x900 and touch landscape 844x390 displayed all eight new textures, interpolated between quarter-tile waypoints and restored the original idle. DOM fallback also displayed all eight frames and idle. Zero console errors or warnings.
- Existing browser lifecycle suite: 20 checks pass, including rotation, held-input release, dialogue/menu input blocking and touch layouts down to 568x256 and 480x320.
- Local evidence: `.omx/state/hana-keyposes/browser-results.json`, directional sample logs, before/after GIF, actual-game GIF and desktop/mobile screenshots. Asset-only visual verdict: 90/100.
- Physical phones and Safari remain untested. This pass changes Hana's left/right walk only; it is not a remaster of every character.

## 2026-08-30 First-Five-Minute Vertical Slice

Current implementation tip: `b6b2bd3` on `codex/mossbell-playable-pass`.

- Holistic visual-verdict: **92/100 pass** — title 90, world 94, HUD 92, feedback 91, transition 90, mobile landscape 93.
- `npm test`: pass, including v2 art hashes/palettes, dialogue paging, scene presentation, interaction targeting, saves, collision, economy, seasons, story, and responsive viewport contracts.
- `npm run build`: pass. Vite still reports the existing large-chunk advisory; it is not a build failure.
- Desktop `1440x900` full tour: pass from NEW GAME through paid seed purchase, three harvests, barn quest, save restore, shipping, ranch, fishing, all regions/interiors, menus, and reset.
- Mobile `844x390` touch full tour: pass for the same route, including 64px dialogue focus mode, interior fades, rotation, held input, BAG, and console/network checks.
- Mobile soak: **614,280ms**, **1,656 moves**, **503 interactions**, **12 sustained paid-play cycles**, DAY 15, 13 fish caught; zero console errors, warnings, or non-cancellation request failures.
- Evidence: `.omx/state/playability-v2/soak-results.json`, `playtest-results.json`, current title/quest/harvest/transition PNGs, and `.omx/state/farm-village-vertical-slice/ralph-progress.json`.
- Art provenance: generated originals and deterministic runtime files are separated under `public/assets/art-remaster-v2/source` and `runtime`; `manifest.json` records source/runtime hashes and the selected palette reference.

Not established by this pass: physical iOS/Android behavior, Safari, thermal/battery performance, speaker/headphone audio quality, accessibility with real assistive technology, or subjective long-session fun.

## Automated Checks

```bash
npm test
npm run lint
npm run build
python scripts/clean-sprite-mattes.py --check
git diff --check
```

`npm test` covers content markers, weather-aware audio mapping, the complete outdoor region loop, mine cliff collision and trapped-save recovery, five building interiors, safe arrivals, room collisions, persistence normalization, expandable `5x4` farming, free shoreline casting, economy purchases, quality-aware shipping, inventory deduction, tool progression, four seven-day seasons, deterministic weather, automatic rain watering, seasonal fishing pools, annual festival rewards, and the complete prologue-to-finale story state machine.

## Runtime Checks

Run the game at `http://127.0.0.1:4193/` and verify:

1. Start with Enter, Space, `E`, or the start button.
2. Enter and leave the farmhouse, seed shop, barn, Hana's cottage, and Jun's cottage.
3. Use the farmhouse bed and confirm the next day begins.
4. Travel Farm Village to Whisper Forest to River Coast to Mine Foothill and back to Farm Village.
5. Confirm transition fades, safe arrival positions, and no blocked exit lanes.
6. Harvest a crop, care for an animal, catch a fish, collect forage, and mine an ore node.
7. Refresh inside a building and outside in another region; confirm location and persistent progress restore.
8. Check MAP, CALENDAR, JOURNAL, AUDIO, SETUP, RESET, and all four inventory tabs.
9. Confirm MAP thumbnails and the local preview use the active seasonal region art; undiscovered regions remain obscured.
10. Confirm CALENDAR shows exactly seven days, one current day, deterministic weather, and the matching seasonal festival.
11. Check desktop `1440x900` and primary mobile landscape `844x390` for overlap and horizontal scrolling. Also rotate through portrait `390x844`, preserving the session and releasing held input.
12. Confirm browser console errors and warnings remain at zero; record expected navigation-cancelled requests separately.
13. Buy a seed and feed, confirm GOLD and stock change once, and plant one purchased seed.
14. Ship one quality crop, remove and re-add it on the same day, then REST and confirm GOLD, inventory deduction, DAY EARNINGS, and the itemized receipt.
15. Upgrade all three tool types and confirm watering area, fishing bite window, mining bonus, level caps, and milestone persistence.
16. Advance Winter 7 to Spring 1 and confirm the year increments once; forced DAY/NIGHT must not advance the date.
17. Plant a crop before a rainy date and confirm it becomes watered without increasing the manual watering streak.
18. Select the fishing rod anywhere along a pond, river, or coast bank; face the water, cast without a fixed fishing-zone marker, and catch one season-specific fish.
19. Complete Harvest Night and Starlight Festival, reload, and confirm each souvenir remains limited to once per year.
20. Open the shipping box and confirm exactly three daily demand items with a `+20%` unit-price bonus.
21. Read the faded mailbox letter, talk to Lumi, and inspect the old village bell; confirm the prologue cutscene can be skipped.
22. Open JOURNAL and confirm MAIN STORY shows four seal slots, checked objectives, and one next destination.
23. Open MAP and CALENDAR; confirm the active destination highlight and four seasonal bell markers are visible without covering existing content.
24. Complete the spring, summer, autumn, and winter action sets in order; confirm only post-activation actions count and each seal is awarded once.
25. Return all four seals to the old bell; confirm the finale, `MOSSBELL KEEPER` record, and bell keepsake persist after refresh without duplicate rewards.
26. Select the hoe, walk toward an empty cell beside the original six plots, confirm FARM MODE holds the player at the edge, and press `E` to create a seventh tilled plot.
27. Refresh and continue; confirm the added plot remains, then inspect Spring, Summer, Autumn, and Winter to confirm the ranch gate stays rectangular with a straight top.
28. In Mine Foothill, confirm the three enclosed cliff terraces reject movement while the west path, central route, upper mining ground, five nodes, and south exit remain reachable.

## Repeatable Browser Verification

Start the built game in one terminal:

```powershell
npm run build
npm run preview -- --host 0.0.0.0 --port 4193 --strictPort
```

In another terminal, point to an existing Playwright installation, then run the desired scope:

```powershell
$env:PLAYWRIGHT_MODULE_PATH = 'C:\path\to\playwright\index.mjs'
node scripts/test-browser-playability.mjs
node scripts/test-browser-playability.mjs --full
node scripts/test-browser-playability.mjs --full --soak
```

- Default: lifecycle and touch-layout gates, including `844x390`, `568x256`, `480x320`, `768x1024`, and `390x844`; open dialogue, 44px gameplay targets, no overlap/occlusion/clipping, rotation, held-input release, drawer Escape/scrim/Tab behavior, and console checks.
- Desktop uses a zero-width inventory rail and closed BAG drawer. Its fixed camera must show the entire current land map with keyboard controls.
- `--full`: follows NEW GAME → mailbox → paid seed purchase → till/seed/water → three harvests → market delivery on desktop and landscape touch. Check that the stall displays the delivered crops, the bag loses exactly three items, and reloading or interacting again preserves both. The tour continues through shipping/rest, animal products, fishing, forest/coast/mine, sea/cavern, wildlife observations, all five interiors, menus, and reload persistence.
- `--soak`: keeps the mobile session active for at least ten minutes through actual purchases, planting, harvesting, fishing, shipping, rest, and periodic reloads. It records elapsed time and real movement/interaction counts, without idle padding or save/state injection. Used alone it runs the mobile tour; combined with `--full` it includes desktop too.
- Edge is the default browser channel. `PLAYWRIGHT_CHANNEL` and `MOSSBELL_TEST_URL` can point to another installed Chromium channel or an existing local preview.
- Each run uses isolated browser contexts, never a person's browser profile or saved game. Source collision data only plans routes; all progression uses ordinary keyboard or touch input.
- JSON reports and screenshots are generated under `.omx/state/playability-v2/`. The modes write `lifecycle-results.json`, `playtest-results.json`, or `soak-results.json`; use the latest dated report for the matching scope. A previous failed report is not proof about a later build.

The larger runtime checklist above also includes long-story/seasonal content beyond this first-play tour. Do not mark all of it manually verified just because the automated state-machine tests pass. Browser touch emulation does not establish physical iOS/Android behavior, thermal performance, audio quality, or subjective fun.

## Asset Contracts

- Outdoor maps: `512x352`
- Building interiors: `384x256`
- Hana and Jun cottage sprites: `128x128`, binary alpha
- All runtime sprites: nearest-neighbor, transparent corners, no white matte
- GPT Image provenance and hashes: `public/assets/art-remaster-v1/manifest.json`
- Economy sprites: GPT Image source sheet with transparent shipping box, coin, seed, feed, and upgrade outputs
- Seasons v1: 22 GPT sources, 16 `512x352` seasonal region maps, and 17 binary-alpha runtime assets with manifest hashes
- Story v1: 7 independent GPT Image sources and 7 binary-alpha runtime assets with hashes in `public/assets/story-v1/manifest.json`
- Story asset processing is limited to chroma removal, alpha crop, nearest-neighbor resize, and validation by `scripts/process-gpt-story-assets.py`
