# Code-only village: verification and handoff

Branch: `codex/code-village`. Original branch: `codex/mossbell-playable-pass`
at `cf7f9be882b214f83aa2b1ac566612882de615e6`. No merge or push was performed.

## Run and compare

- Original: http://127.0.0.1:4193/
- Code village: http://127.0.0.1:4193/?village=code
- Code DOM fallback: http://127.0.0.1:4193/?village=code&renderer=dom
- The same flag works on the existing development server at http://localhost:5173/.
- The prior single-barn pilot remains available through `?barn=code`.

The flag changes Farm Village presentation and its connected room presentation.
Other exploration regions retain existing art. The intro, music and common UI
remain; no public image asset was changed or removed. The mode uses the existing
save schema and keys. Automated tests use isolated browser contexts, never the
user's browser profile or saved game.

## Architecture and changed files

- `src/game/codeVillage/art.ts`: shared palette, integer-pixel drawing commands.
- `terrain.ts`: grass/lanes/soil/water/border and room floors, derived from live
  collision/water/building data; 512x352 outdoor art on the existing32x22 grid.
- `buildings.ts`, `props.ts`: six buildings and17 props with common roof,
  window, threshold, shadow and material rules.
- `actors.ts`, `crops.ts`: directional residents, tools, animals, six crop types
  and effects. Four authored walk phases have16 cached subposes. Stance boots
  counter body translation instead of remaining fixed inside a sliding sprite.
- `furniture.ts`: room-sized furniture and small tool/product geometry.
- `source.ts`, `registry.ts`: opt-in snapshot projection and generated caches.
  Existing asset paths identify semantics only; they are never sampled as art.
- `MossbellFarmGame.tsx`: mode selection and shared code artwork across world,
  indoor actors/furniture, DOM fallback, player portrait and map preview.
- `BootScene.ts`: skips generated identifiers instead of requesting image URLs.
- `WorldScene.ts`, `bridge.ts`: generated textures, render-waypoint movement,
  stationary idle, action preservation and rendered-foot camera following.
- `styles.css`: code-mode-only native-size corrections; original styles retained.
- Tests under `scripts/test-code-village*.mjs`,
  `scripts/test-browser-code-village*.mjs`, and `actors-crops.test.mjs`.

Static drawing commands are cached as Phaser textures or DOM data URLs. This is
code-authored geometry, not old PNGs with a filter. The code mode preserves React
movement/collision authority, entrances, crop/economy logic and persistence.
The170ms input cadence was not changed by this goal.

## Requirement audit

| Requirement | Current evidence |
| --- | --- |
| Separate branch; preserve existing work | New branch created before implementation; original branch still cf7f9be; prior code-barn files carried forward. |
| Preserve intro and original assets/mode | No public asset diff. Four-mode browser comparison reports identical intro URL; original first-quest suite22/22 passed. |
| React + Phaser; no new dependency | Package dependency lists and lockfile unchanged. |
| Code terrain and matching collision | `test-code-village.mjs` checks704 cells against authoritative water/blocked masks and four seasonal generated maps. Grass/paths remain walkable; existing protected farming zones remain in force. |
| Code buildings/props | Six buildings/17 props pass native dimensions, unclipped geometry, palette, determinism and threshold tests. |
| Four-way residents and real gait | Six resident variants; distinct contact/passing/idle in all directions; subposes and world-relative stance checks pass. Actual keyboard/touch traces contain16 gait textures. |
| Grounded camera, stops, walls, turns | 16 actual Scene/bridge simulations plus610 real-browser samples. Camera matches rendered feet each sample; blocked/released actors settle. Right-facing contact-to-passing sole drift max1.595px desktop /1.750px touch, within one2px art pixel. |
| Complete farm/dialogue/indoor/save route | Code suite22/22: mailbox, paid seed purchase, till/plant/water, three harvests, barn, first quest, refresh/continue, shipping/rest and Jun's doorway on both viewports. |
| Desktop/mobile and rotation | 1440x900 keyboard and844x390 touch; existing short-screen/rotation/input-release gates also passed. |
| No mixed original world art | Actual renderer inspection finds43 world images all using code-village textures; DOM fallback has43 generated data URLs. Default inspection finds original textures only. |
| Visual inspection | Representative gallery, full village, mobile, DOM and shop screenshots inspected. Common scale and roof perspective; room NPC/hero both use24x32 art at equal displayed width. |
| Deliverables | Same-position comparison, two real-play MP4s, traces, source/tests and live4193/5173 servers. |

## Latest browser evidence

- Code route: `play-final/playtest-results.json`, 2026-09-08T02:35:46.802Z,
  desktop176 moves/68 interactions; mobile175 moves/69 interactions.22 passed,
  zero console errors/warnings and non-cancellation request failures.
- Original route: `play-original/playtest-results.json`,
  2026-09-08T02:35:53.500Z,22 passed, no errors.
- Motion: `motion/results.json`, 2026-09-08T02:30:03.440Z,305 samples per viewport.
- Comparison: `comparison/results.json`, 2026-09-08T02:41:37.310Z,
  all four cases start at player(2,7). Latest shop screenshot verifies the final
  CSS-only indoor NPC size correction separately.
- All paths above are under `.omx/state/code-village/`.

## Media

Under `.omx/state/code-village/deliverables/`:

- `village-before-after.png`: original/code at identical player position/viewports.
- `code-village-desktop.mp4`: 1440x900 H.264,67.04 seconds.
- `code-village-mobile.mp4`: 844x390 H.264,79.44 seconds.
- `play-contact.png`: sampled real gameplay stages; the full video is authoritative.

## Reproduce checks

```
npm test
npm run lint
npm run build
```

Set `PLAYWRIGHT_MODULE_PATH` to the installed Playwright module. Then:

```
node scripts/test-browser-code-village.mjs
node scripts/test-browser-code-village-art.mjs
```

For the recorded code route set `MOSSBELL_TEST_URL` to the code URL,
`MOSSBELL_TEST_OUTPUT` to a workspace evidence folder, and optionally
`MOSSBELL_VIDEO_DIR` to a recording folder, then:

```
node scripts/test-browser-playability.mjs --full --village-only
```

## Limits

This completes the comparison village and its required play loop, not a visual
rewrite of every exploration region or the entire story. HUD icons and intro
may still use original images. Physical iOS/Android, Safari, battery/thermal
behavior, assistive technologies and long-session subjective enjoyment are not
established. The existing large-chunk build advisory remains. Automated checks
and the visual review are separate evidence; tests do not prove artistic preference.
