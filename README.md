# Mossbell Farm

Mossbell Farm is a cozy 2D pixel RPG built with Vite, React, TypeScript, and Phaser. React owns game rules and saves; Phaser renders the world and forwards input.

## Play

```text
Enter / Space / E  Start
WASD / Arrow Keys  Move
E / Space          Interact, enter, fish, forage
1 / 2 / 3          Hoe, seeds, watering can
4                  Fishing rod
5                  Pickaxe
6                  Fence hammer
```

On phones and other touch devices, play in landscape. Hold a direction on the left D-pad and slide to turn. The right `E` button describes the current action. The bottom toolbar selects all six tools. `BAG` opens the inventory drawer and the destination button opens the map. Portrait mode remains usable and shows a rotation hint. Rotating keeps the current game and releases held movement.

The primary handheld layout is `844x390`. Shorter/narrower landscape screens use a two-row arrow cluster and a three-column toolbar, keeping the gameplay buttons at least `44x44`. A mouse-driven desktop retains the fixed inventory rail even at the same window width.

### Install and play offline

1. Open the production site over HTTPS on your phone. Use the browser's install option or Safari's Share menu and choose **Add to Home Screen**. Launch the game from that icon before starting a new save.
2. Start or continue a game, open the sliders button at the top right, and choose **설정 → 오프라인 플레이 → 저장**. The download size reflects the files still missing. Keep the game open until it says **인터넷 없이 플레이할 수 있어요.** If interrupted, tap **다시 시도** to fetch the remaining files.
3. Switch on airplane mode, reopen the game and tap **CONTINUE**. After an update, check the same setting for new files. Clearing site data removes both offline files and local saves. Progress stays in this browser or installed app on this device and origin. There is no cloud sync.

The game pauses village time and fishing when hidden. A full restart still follows the existing morning start and crop growth rules. Under **설정**, touch players can open the job guild, toggle camera tracking and reduce background effects. The Kingdom preview at `/?scene=kingdom` uses the same D-pad.

### First route

1. Choose `NEW GAME` and read the market request in the mailbox beside the starting position.
2. Enter the purple-roofed seed shop and inspect the shelf on the left. You can use the seeds already in your bag or buy more before leaving.
3. Return to the field: hoe → seeds → watering can → harvest. Repeat until three village crops are harvested; the guide names the next action and target plot.
4. Bring three crops to the market stall and press `E`. The stall takes three unreserved crops from your bag and displays the varieties you delivered. The display stays stocked when you return or reload.
5. Examine the small sign hanging from the stall and turn it over. Follow its mark to Jun in the red barn, then return to the stall. The delivered crops and the market story resume through `CONTINUE`.
6. After the first market day, the crafting notebook has a milk handcart for Jun. Gather two pieces of wood and one copper ore, build it, and bring it to the market. Look for Jun and his churn at the stall in daylight and at the barn in the evening.

The world contains four connected `32x22` regions:

- Farm Village: a top-down village with crops, a market stall, livestock, NPC quests, and five building interiors
- Whisper Forest: forage items and a forest quest
- River Coast: river and coast fishing
- Mine Foothill: ore, crystals, and a mining quest

Enter the farmhouse, seed shop, barn, Hana's cottage, and Jun's cottage by approaching their doors and pressing `E`. Edge roads connect the four outdoor regions without reloading the page.

The River Coast dock also leads to a sailing area, and Mine Foothill has a deeper cavern with ore and wildlife observations.

## Systems

- Six crops with growth stages and quality grades
- Three chickens and two cows with daily care and products
- Day, night, dates, NPC schedules, quests, and celebrations
- Pond, river, and coast fishing
- Daily forage and mining nodes
- BAG, FARM, RANCH, and FORAGE inventory tabs
- Persistent progress through `localStorage`
- Region-aware background music from `public/assets/audio/`
- GOLD economy with seed and feed purchases
- Farmhouse shipping box with next-day quality-aware receipts
- Two-level watering can, fishing rod, and pickaxe upgrades
- First shipment, 1,000 GOLD, and master-tool milestones
- Spring, Summer, Autumn, and Winter with exactly seven days per season and persistent year rollover
- Deterministic Sunny, Rain, Windy, and winter-only Snow weather; rain waters crops automatically
- Four season-specific fish plus Harvest Night and Starlight Festival rewards
- Three daily seasonal shipping demands with a visible `+20%` price bonus

## Art

The four land regions use an overhead view. Touch screens start in follow mode and desktops start with the whole region visible. A saved camera choice or a `?camera=overview` or `?camera=follow` link overrides the default. Farm Village uses its original seasonal maps from `public/assets/seasons-v1/maps/`. The houses, barn, shop and villagers use illustrated sprites from `public/assets/art-remaster-v2/runtime/`. The market displays the three crops in the delivery record. Open `?village=code` to preview the procedural sprite set.

For a new road, import the appropriate `{season}-paths.png` from `public/assets/village-terrain/` on a 32×32 pixel grid. All four seasons use the same 16 tiles for grass, straight stretches, bends, dead ends and junctions. Add the exit values (north 1, east 2, south 4, west 8) to get the tile index, counting from zero across each row. For example, tile 6 turns from east to south and tile 15 is a crossroads.

The same folder holds the seasonal material sheets. Each `{season}-tiles.png` contains 16×16 pixel tiles in four columns. Rows 1–3 hold grass, 4–6 packed dirt and 7–9 pond water. To assemble an alternate layout, edit `TRAILS` in `scripts/build-village-ground.py` and run `python scripts/build-village-ground.py`. To resample the sheets from the original paintings, run `python scripts/build-village-tiles.py` first. Both scripts use Pillow.

Seasonal GPT Image map edits, transparent fish, icons, particles, festival props, source files, and SHA-256 hashes are tracked in `public/assets/seasons-v1/manifest.json`.

The five building interiors are `384x256`. Each base outdoor map uses a `512x352` painting on a rectangular `32x22` game grid. Buildings, crops and characters draw over it in foot-depth order. Transparent sprites use binary alpha and nearest-neighbor rendering.

## Development

```bash
npm install
npm run dev -- --port 4193
npm test
npm run lint
npm run build
python scripts/clean-sprite-mattes.py --check
```

Local game: [Mossbell Farm](http://127.0.0.1:4193/).

See `VERIFY.md` for the repeatable real-browser first-quest tour, rotation tests, and ten-minute touch-play soak. These use an already installed Playwright runtime and do not add a project dependency.

### PWA verification

Run `npm run build` and `npm run preview -- --port 4288 --strictPort`. The service worker is generated from the final production files. Development mode leaves it disabled. Set `PLAYWRIGHT_MODULE_PATH` to your installed `playwright/index.mjs` and `MOSSBELL_TEST_URL` to `http://127.0.0.1:4288/` or the HTTPS preview. Run each test in a separate disposable browser context.

```sh
node scripts/test-browser-pwa.mjs
node scripts/test-mobile-lifecycle.mjs
node scripts/test-kingdom-touch.mjs
```

The two existing game fonts are bundled for offline use. See [Pretendard 1.3.9](public/fonts/Pretendard-LICENSE.txt) and [Galmuri9 2.40.3](public/fonts/Galmuri-OFL.md) for their licenses.
