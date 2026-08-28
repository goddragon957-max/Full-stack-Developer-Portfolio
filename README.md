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

On phones and other touch devices, play in landscape. The left D-pad supports holding a direction, the right `E` button describes the current action, and the bottom toolbar selects all six tools. `BAG` opens an inventory drawer; the destination button opens the map. Portrait mode remains usable and shows a rotation hint. Rotating keeps the current game and releases held movement.

The primary handheld layout is `844x390`. Shorter/narrower landscape screens use a two-row arrow cluster and a three-column toolbar, keeping the gameplay buttons at least `44x44`. A mouse-driven desktop retains the fixed inventory rail even at the same window width.

### First route

1. Choose `NEW GAME` and inspect the mailbox beside the starting position.
2. Follow the destination marker to the seed shop, inspect its shelf, and buy seeds with GOLD.
3. Return to the field: hoe → seeds → watering can → harvest. Repeat until three village crops are harvested; the guide names the next action and target plot.
4. Inspect the barn, then return to the village quest board to finish the first request.
5. Try next-day shipping, livestock care, pond fishing, and the connected exploration routes. Progress is restored through `CONTINUE` after a reload.

The world contains four connected `32x22` regions:

- Farm Village: crops, livestock, NPC quests, and five building interiors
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

Runtime maps, characters, animals, buildings, interiors, crops, fish, props, and effects use GPT Image source artwork processed into pixel-aligned PNG assets. The source files, runtime files, hashes, and provenance are recorded under `public/assets/art-remaster-v1/`.

Seasonal GPT Image map edits, transparent fish, icons, particles, festival props, source files, and SHA-256 hashes are tracked in `public/assets/seasons-v1/manifest.json`.

The five building interiors are `384x256`. Outdoor maps remain `512x352`. Transparent sprites use binary alpha and nearest-neighbor rendering.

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
