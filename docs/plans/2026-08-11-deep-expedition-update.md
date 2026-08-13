# Draft Spec: Deep Expedition Update

> Status: **Draft — awaiting user review before implementation**

## Assumptions

1. The cave remains a `32x22` outdoor-scale map and is entered from Mine Foothill; it is not added to the fixed 2x2 land-world grid.
2. The cave is a special region like Mossbell Sea: it has a persistent return route, does not affect the four-land-region `WORLD EXPLORER` milestone, and reuses the mine ambience unless a dedicated audio asset is supplied.
3. “Hunting” means a non-graphic field-hunt loop for wild creatures, fully separate from ranch animals: discover a track, follow it, make a contextual capture/hunt action, then receive a reward and journal entry.
4. The first slice does not add a combat/HUD system, health, enemies, or real-time animal AI. It prioritizes clear exploration feedback and a reliable `E` interaction loop.

## Objective

Add a coherent exploration update to Mossbell Farm:

- A cave region behind Mine Foothill with safe entry/return, collision, map art, minerals, and hunting tracks.
- A detailed local minimap that makes navigation useful rather than decorative.
- A lightweight wildlife-tracking hunt loop that rewards exploration without affecting the farm’s cared-for animals.

Success means a player can enter the cave, navigate it using a readable map, find and complete one wildlife trail, retain the reward after refresh, and return safely to Mine Foothill with no regression to the existing four-region loop or sea route.

## Tech Stack

- Vite, React, TypeScript, Phaser 4.2
- Existing localStorage domain modules and static Node/Python verification scripts
- Generated PNG assets under `public/assets`; no new runtime dependency

## Commands

```powershell
npm test
npm run lint
npm run build
npm run dev -- --host 0.0.0.0 --port 4173
npm run preview -- --host 0.0.0.0 --port 4193 --strictPort
```

## Project Structure

```text
src/game/openWorld.ts               region identity, travel, persistence, collision dispatch
src/game/mineCavern.ts              cave map contract, entry/return, cave collision
src/game/worldTerrain.ts            land-only terrain and water masks (unchanged for cave)
src/game/huntingLoop.ts             tracking/hunt state, rewards, daily refresh
src/game/phaser/worldRegions.ts     generic Phaser region registry
src/components/MossbellFarmGame.tsx gameplay orchestration, interactions, map UI
src/styles.css                      minimap layers, legend, cave-map card
public/assets/mine-cavern-v1/       cave map and wildlife sprite assets
scripts/test-mine-cavern.mjs        cave route/collision/asset contract
scripts/test-hunting-loop.mjs       hunt state and persistence contract
scripts/test-open-world.mjs         regression guard for state migration/reachability
```

## Code Style

- Keep domain rules pure and framework-free in `src/game/*`.
- Make state migrations permissive: old saves retain existing region positions and receive safe defaults for new fields.
- Keep rendering and input orchestration in `MossbellFarmGame.tsx`; Phaser stays a renderer/input adapter.
- Use existing `RegionId`, `WorldPosition`, and `isRegionBlocked` patterns instead of a parallel world model.

```ts
export function revealLocalMap(state: OpenWorldState, region: RegionId, position: WorldPosition) {
  const revealed = getRevealCells(region, position, 2);
  return {
    ...state,
    exploredCells: {
      ...state.exploredCells,
      [region]: uniqueCellIds([...state.exploredCells[region], ...revealed]),
    },
  };
}
```

## Feature Scope

### 1. Mossbell Cavern

- Stable special-region id: `mossbell-cavern`.
- Entry interaction near the Mine Foothill cave mouth and a visible return lift/rope inside the cave.
- Fixed 512x352 PNG map rendered at the existing 32x22 logical grid. The cave art is season-invariant, as the sea route is.
- Explicit collision geometry/mask and safe arrival checks. Every entry, return, forage node, track, and possible target must be reachable from the spawn component.
- Four to five cave ore/forage nodes, plus at least two wildlife tracks.
- It appears as a special expedition card on MAP, not as a fifth land tile in the 2x2 world map and not as a fast-travel destination in the first slice.

### 2. Detailed Local Minimap

For outdoor scenes, the existing baked background remains the base layer. The new overlays add:

- a 32x22 walkability layer that distinguishes walls/blocked ground and water from usable terrain;
- local fog that lifts around visited cells and persists with the open-world save;
- a directional player arrow rather than a neutral dot;
- visible exits/entry anchors, fast-travel signs, story target, nearby NPC/door/prop markers;
- forage, ore, and hunt-track markers only after their local cells are revealed; consumed nodes disappear;
- a compact legend and status line (`EXPLORED`, active trail, nearest exit).

Indoor maps retain the current map-art + entity-marker treatment in this slice. They do not use cave/outdoor fog logic.

### 3. Field Hunt (non-graphic)

The initial loop is deliberately small:

1. Walk to a revealed `track` marker and press `E` to inspect it.
2. The trail resolves into a nearby wildlife encounter in the same region.
3. Face the creature within the interaction range and press `E` to complete the field hunt.
4. The creature leaves the scene; a material reward and first-discovery journal entry are recorded.

Initial content:

- Whisper Forest: hare trail → field ration / soft hide.
- Mossbell Cavern: crystal beetle trail → shell shard / rare glimmer core.

The gameplay is non-graphic. The UI communicates tracking and a clean capture/hunt result; it never uses blood, damage bars, or ranch-animal assets. Shipping integration is explicitly deferred until the reward balance is playtested.

## Persistence and Compatibility

- Preserve `portfolio-open-world-v1`; normalize old saved states by creating safe defaults for cave position and local revealed cells rather than discarding the save.
- Add a separate `portfolio-hunting-loop-v1` key so hunting can evolve independently from foraging.
- Cave discovery is added to generic `RegionId` records, but land-region counts, four-land fast travel, story region contracts, and `WORLD_MAP_REGION_ORDER` remain unchanged.
- Cave and hunting assets must be explicitly validated by file-existence and PNG dimensions tests.

## Testing Strategy

- Add static contracts for cave entry/return, map size, asset paths, safe spawn, collision, and no accidental fifth 2x2 land node.
- Extend open-world tests to prove old-save normalization, special-region reachability, and no trapped cave positions.
- Add pure hunting-loop tests for daily reset, wrong-order interaction, successful reward, duplicate prevention, and save normalization.
- Extend Phaser/world-region checks to cover the cave registry without breaking the single generic `WorldScene`.
- Extend content smoke checks for the new visible data markers and assets.
- Run the full `npm test`, lint, build, and a browser smoke on a strict preview port. Browser QA includes cave entry/return, minimap fog/legend/player direction, one hunt completion, refresh persistence, desktop/mobile overlap, and zero console errors.

## Boundaries

- **Always:** preserve current save keys, keep outdoor maps at 32x22 / 512x352, validate every new gameplay anchor against collision/reachability, use original generated art, and run the full verification suite.
- **Ask first:** change the hunting tone to graphic combat, introduce enemy health/combat, add runtime dependencies, add paid/remote services, change the fixed 2x2 land topology, or integrate hunt rewards into the shipping economy.
- **Never:** reuse ranch animals as wildlife, reset existing progress to migrate saves, add a normal website surface, copy commercial farming-game assets, or silently alter existing land collision fingerprints.

## Success Criteria

- [ ] Mine Foothill exposes a reachable cave-mouth interaction and Mossbell Cavern exposes a reachable return interaction.
- [ ] The cave holds a 512x352 original map asset, a 32x22 collision model, safe spawn/return positions, and all content anchors are reachable.
- [ ] The four-region loop, sea route, fishing, farming, ranching, and existing saves continue to work.
- [ ] MAP shows the cave as a special expedition card, not a fifth node in the 2x2 land grid.
- [ ] Local outdoor minimaps show terrain detail, fog/discovery, player facing, exits, known points of interest, and context-sensitive resource/trail markers.
- [ ] At least one forest and one cave wildlife trail can complete exactly once per day and persist its reward/journal discovery after refresh.
- [ ] No farm/ranch animal can be selected, tracked, or used by hunting code.
- [ ] Automated verification, browser QA, lint, and build all pass.

## Implementation Plan

### Phase 1 — Cave foundation

#### Task 1: Define cave world contract

- Acceptance: a `mineCavern.ts` module declares the special id, invariant map asset, entry/return anchors, collision, and safe route data.
- Verify: focused cave contract test proves all anchors exist, fit the 32x22 grid, and are reachable.
- Files: `src/game/mineCavern.ts`, `scripts/test-mine-cavern.mjs`.
- Dependency: none.

#### Task 2: Integrate the special region

- Acceptance: open-world state, audio, season asset routing, Phaser registry, and map UI recognize the cave while land-grid behavior remains four regions.
- Verify: `npm test`, cave entry/return in browser, and existing sea-route test pass.
- Files: `src/game/openWorld.ts`, `src/game/seasonSystem.ts`, `src/game/audioSystem.ts`, `src/game/phaser/worldRegions.ts`, `src/components/MossbellFarmGame.tsx`, existing world tests.
- Dependency: Task 1.

### Checkpoint: Cave travel

- [ ] Cave art and collision match the planned anchors.
- [ ] Existing four-land and sea navigation pass unchanged.

### Phase 2 — Detailed minimap

#### Task 3: Add local exploration state and map semantics

- Acceptance: moving outdoors reveals/persists nearby cells; semantic helpers classify map cells and markers without duplicating collision logic.
- Verify: focused state tests cover migration, reveal radius, special regions, and hidden/visible marker rules.
- Files: `src/game/openWorld.ts`, `src/game/minimap.ts`, `scripts/test-open-world.mjs`, `scripts/test-minimap.mjs`.
- Dependency: Task 2.

#### Task 4: Render detailed minimap and expedition cards

- Acceptance: MAP displays fog, terrain, direction, exits, POIs, a legend, and sea/cave special cards without clipping on desktop or mobile.
- Verify: content/static test, browser screenshots at 1440x900 and 390x844, zero console errors.
- Files: `src/components/MossbellFarmGame.tsx`, `src/styles.css`, `scripts/smoke-content.mjs`, `scripts/test-game-menu.mjs`.
- Dependency: Task 3.

### Checkpoint: Navigation readability

- [ ] A player can identify their facing, return point, known exit, and visible/hidden resource state from MAP alone.

### Phase 3 — Hunt vertical slice

#### Task 5: Add pure hunt domain and original wildlife assets

- Acceptance: daily tracks, inspect/resolve state transitions, non-duplicated rewards, save normalization, and original transparent sprites are available.
- Verify: hunt-domain test and asset-dimension/alpha checks pass.
- Files: `src/game/huntingLoop.ts`, `public/assets/mine-cavern-v1/`, `public/assets/hunting-v1/`, `scripts/test-hunting-loop.mjs`.
- Dependency: Task 2.

#### Task 6: Connect tracks, encounters, rewards, and minimap

- Acceptance: the forest and cave each support the complete `track → encounter → reward` interaction and map representation; ranch animals remain excluded.
- Verify: browser completes one hunt in each region, refreshes, and sees the persisted record/reward.
- Files: `src/components/MossbellFarmGame.tsx`, `src/game/phaser/worldRegions.ts`, `src/styles.css`, `scripts/smoke-content.mjs`.
- Dependency: Tasks 4–5.

### Final Checkpoint

- [ ] `npm test`, `npm run lint`, and `npm run build` pass.
- [ ] Strict-port browser QA passes with zero console errors.
- [ ] Scope, assets, save migration, and remaining balance work are reviewed with the user.

## Risks and Mitigations

| Risk | Impact | Mitigation |
| --- | --- | --- |
| New cave map art does not match collision anchors | Player can be trapped or walk through walls | Generate/assemble art from a fixed 32x22 coordinate plan, then validate every anchor with reachability tests and a collision overlay. |
| `RegionId` expansion breaks string-replacement test loaders | Full suite fails or tests become misleading | Update dedicated loaders with exact cave imports and add a focused cave test before broad integration. |
| 704 minimap tiles create needless render churn | MAP opening feels heavy | Render only while MAP is open; memoize marker/tile inputs and keep each cell presentational. |
| Hunting overlaps ranch behavior | Cozy tone and game rules become confusing | Separate `huntingLoop` state/assets/types; never accept `AnimalId` or ranch coordinates. |
| Detailed minimap becomes visually noisy | Navigation regresses | Prioritize player/exit/active trail; use a small legend and hide unrevealed/consumed markers. |

## Open Questions for Review

1. Keep the proposed non-graphic field-hunt tone, or should rewards explicitly include meat/leather and later shipping support?
2. Should the cave be named **Mossbell Cavern**, or do you want a different Korean/English in-game name?
3. For the first release, is one forest species + one cave species enough, or should hunting launch with three species?
