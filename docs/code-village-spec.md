# Code village goal

Branch: `codex/code-village`, base `cf7f9be`. Existing uncommitted code-barn pilot
was carried forward without overwriting it. Normal mode and all original assets
stay unchanged. The new mode is opt-in via `?village=code`.

## Shared artwork contract

- `src/game/codeVillage/art.ts`: integer art pixels, common palette, rectangle
  commands and scan-converted polygons. One art pixel =2 world pixels.
- Logical grid32x22, world tiles32px, terrain art512x352; actor art24x32 displayed48x64.
- Buildings64x64 art displayed128x128 (shop64x51 keeps its current frontage);
  front doors, feet and contact shadows stay inside existing footprints.
- Warm cream/wood, clay roofs, sage grass and teal water; no PNG sources or
  filters in code artwork. SVG/canvas/GPU caches generated from commands are allowed.
- Lighting from upper left, RPG orthographic projection, stable body dimensions,
  four directional contact/passing phases plus a distinct neutral idle.
- Four authored phases are interpolated into16 cached subposes in the final code
  mode. Stance soles counter body travel; the input cadence stays170ms.

## Work packages

1. Main: semantic terrain, asset registry, projection into existing React/Phaser
   snapshots and DOM fallback, mode flag, default-mode invariants and integration QA.
2. Buildings: farmhouse/shop/barn/cottages/market plus mailbox/board/box/bell/sign,
   fence pieces and room furniture, all using the common painter.
3. Actors: player/resident four-way idle/walk and tools/actions, crop stages and
   animals/effects using the same palette/grid.
4. Movement: code-mode camera follows rendered feet; no gait while blocked or
   stopped, facing changes preserve contact; default behavior stays unchanged.

## Verification and deliverables

Verify a representative building/actor/terrain patch before broad integration.
Then run static tests, lint/build and real input on desktop1440x900 and touch844x390:
mailbox, seed purchase, till/seed/water/harvest, barn entry/exit, dialogue and reload.
Check starts/stops/walls/turns/rotation/camera and actual frame/foot movement.
Capture same-position original/code comparisons and walking/farming recordings.
Keep a server live; provide both URLs and honest remaining device/human gates.
Do not mark goal complete from tests alone: inspect visuals and all required artifacts.
