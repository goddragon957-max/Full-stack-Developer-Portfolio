# Village overlap correction

The approved pixel-art backgrounds, intro, building PNGs and soil sprites are
unchanged. The rejected terrain/recolor experiment is kept only under ignored
`.omx/state/rejected-village-art-v3`; the rejected building-pad experiment is
under `.omx/state/rejected-building-pads`. Neither is referenced at runtime.

## Placement and occlusion

- The barn moves from `(1,16)` to clear pasture at `(6,9)`, keeping its 4x4
  size. Its door is `(8,13)` above the existing ranch fence. Legacy interior
  saves exit through this current door instead of the former forest-side site.
- The seed shop keeps its y=7 frontage and original 160:128 image ratio, with
  a 4x3.2 footprint at `(6,3.8)`, clearing the round plaza's painted edge.
- The shipping box moves from `(3,14)` to `(3,15)`, opening Jun's doorway.
- Keeper/Jun patrols clear the board, shipping box, building footprints, pond
  and default fences. All 192 phase/tick poses include rendered PNG overhang.
- Phaser depth follows the rendered feet while interpolating; a future grid
  coordinate can no longer pull a character in front of a building too early.

## Input

Held player movement uses170ms per tile (between the original140ms and the
rejected210ms). First presses and direction changes are immediate. NPCs retain
their original280ms patrol tick. Player foot poses span10px each; Hana's four
poses span8px each, completing one cycle over a32px patrol leg.

## Verification

`npm test`, `npm run lint`, `npm run build`, and `git diff --check` guard the
source contracts. New tests cover depth during north/south interpolation,
door clearance, full patrol footprints and the relocated barn's collision.

For the layout-focused browser route:

```
node scripts/test-browser-playability.mjs --full --village-only
```

This runs existing lifecycle/touch checks plus actual seed purchases, three
harvests, new barn entrance/exit, first quest, save restore, shipping/rest, and
Jun's cleared doorway on desktop and844x390 touch emulation. It does not claim
the full world/season/story route. Physical phones and Safari remain untested.

Evidence is under `.omx/state/village-layout-fix/` and the latest timestamped
`.omx/state/playability-v2/playtest-results.json`.
