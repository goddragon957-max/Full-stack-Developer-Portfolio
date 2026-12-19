---
name: mossbell-visual-craft
description: Preserve and extend Mossbell Farm's high-detail cozy 16-bit illustrated pixel-art quality, warm walnut-wood and brass HUD, fullscreen follow-zoom camera, world-space lighting, seamless multi-region maps, job system, and living NPCs. Use whenever adding regions, buildings, NPCs, HUD elements, lighting, or gameplay features to Mossbell Farm.
---

# Mossbell Visual Craft Skill

Use this skill for **every** visual, map, NPC, UI, or gameplay change in Mossbell Farm so the game never regresses into sterile SaaS pills, muddy letterboxed views, low-detail geometric blockouts, or style-mismatched sprites.

## 1. Non-Negotiable Visual Identity

### A. Artwork Direction (Handcrafted Warm 16-Bit Illustrated Pixel Art)
- **Preserve the warm, painterly 16-bit SNES/GBA illustration aesthetic** established by `public/assets/seasons-v1/maps/` and `public/assets/art-remaster-v2/runtime/`.
- **Never** replace illustrated maps with flat geometric polygons (like the deprecated `village-expansion-v1` blockout) or low-res 16×16 generic code blocks.
- **Logical Grid & Resolution**:
  - Outdoor regions: `32×22` logical tiles, `512×352` base painting (`16px` map pixel per `32px` world tile), `image-rendering: pixelated` and `Phaser.Textures.FilterMode.NEAREST`.
  - Characters & NPCs: `48×64` display sprites centered on a `32px` column, feet grounded near the bottom edge, soft dark warm-brown outlines (`#2d2114`), upper-left directional lighting.
  - Sprites MUST have clean binary alpha transparency with **zero white/magenta halo mattes**.

### B. Fullscreen Follow-Zoom Camera (Zero Dead Letterbox Bars)
- Default outdoor camera mode is **`follow`** (`compactViewport: true`, `minimumZoom: 1.5` desktop / `1.25` touch), filling 100% of the viewport edge-to-edge with smooth 60fps `renderedPlayer` tracking inside `WorldScene.ts`.
- Players can toggle to **`overview`** (`?camera=overview` or HUD quick bar `확대`/`전체`) anytime without losing coordinates or saves.

### C. Signature Mossbell Wood & Parchment HUD
- **Floating In-World HUD Chrome** (Region Nameplate, Objective Chip, Quick Mood Bar, Job Crest, Gear/BAG buttons, Quick Tool Dock, Dialogue Box, World Waypoints):
  - Surface: `--hud-surface` (`rgb(44 30 18 / 92%)` espresso-walnut)
  - Trim: `2px solid var(--hud-border)` (`#d6a85f` warm brass gold)
  - Ink: `--hud-ink` (`#fff4d2` warm cream), `--hud-muted` (`#dec89b`), `--hud-accent-text` (`#f3d284`)
  - Active accent: `--hud-surface-active` (`#578244` moss sage green)
- **Open Panels & Modals** (BAG Drawer, Settings, Seed Shop, Guild Hall, Calendar):
  - Warm handmade sunlit parchment (`--card: #faf1de`, `--border: #cfb98e`, `--foreground: #2a1f15`, `--primary: #3d6d43`).
- **Strict Token Rule**: `src/game-ui.css` MUST NEVER contain literal color values (`#hex`, `rgb()`, `rgba()`, `hsl()`). Declare all colors as semantic variables in `src/styles.css` and reference `var(...)` in `src/game-ui.css`.

### D. Living World Atmosphere & World-Space Lighting
- Outdoor regions MUST render:
  1. `.village-lighting` directional sunbeams (dawn/day), golden-hour gradient (sunset), and rich twilight indigo (night).
  2. `.village-glow-layer` synced to `activeWorldCameraStyle` (`--world-scale`, `--camera-left`, `--camera-top`): warm amber candlelight pools (`mix-blend-mode: screen`, `0.52` peak so pixel line-art never washes out!) at building windows/lanterns/crystals + gliding `.world-player-lantern` + twinkling `.world-firefly` dots at night.
  3. `.seasonal-atmosphere-layer`: gentle drifting blossom petals (spring), sunlit motes (summer), autumn leaves (autumn), and snow flurries (winter) on clear days.
- All HUD plaques (`region-nameplate`, `quick-mood-bar`, `game-objective-chip`, `job-badge`) MUST sit at `z-index >= 82` inside `.game-overlay-layer` so night overlays never dim HUD text.

## 2. Adding New Regions, Buildings & NPCs Safely

1. **Preserve the Canonical 2×2 Seam Contract**:
   - `scripts/test-world-composition.mjs` enforces that the original 4 regions (`farm-village`, `whisper-forest`, `river-coast`, `mine-foothill`) have exactly 2 canonical `REGION_EXITS` each.
   - Add new expansion regions (like `sunmeadow-plaza`, `mossbell-sea`, `mossbell-cavern`) as dedicated modules with explicit portal/edge gateways wired in `openWorld.ts` and `MossbellFarmGame.tsx`, keeping `WORLD_SEAMS` untouched.
2. **Generate Art Matching Style Anchor**:
   - Always describe: *"cozy 16-bit top-down SNES/Stardew illustrated pixel art, warm saturated greens and ochre dirt paths, soft dark-brown outlines, upper-left warm sunlight, crisp pixel clusters, no text, no UI"*.
   - For maps: specify exact road entry/exit edge locations so the road connects visually to the adjacent region's gate, then downscale/crop cleanly to `512×352` (`32×22` tiles × `16px`).
   - For NPCs: generate front/side cozy chibi villagers on a flat chroma background, strip background & halo pixels cleanly with alpha matte cleanup, and normalize to `48×64` grounded at bottom center.
3. **Never Break Existing Contracts**:
   - Keep `src/components/ui/button.tsx` ownership intact (`eslint.config.mjs` enforces `shadcn/no-raw-colors`, `shadcn/no-arbitrary-values`, `shadcn/no-restyle`, `shadcn/no-inline-styles`, `shadcn/require-static-classes`).
   - Use static class names + `data-*` attributes + CSS custom variables for custom game HUD controls.

## 3. Mandatory Verification Gate (Every Change)

Before claiming any visual or expansion task complete, run ALL of:
1. `npm run lint` (`tsc --noEmit` + `eslint src --max-warnings 0` + `scripts/test-game-ui-tokens.mjs`)
2. `npm run test:design`
3. Core gameplay & world tests:
   - `node scripts/test-phaser-renderer.mjs`
   - `node scripts/test-viewport-layout.mjs`
   - `node scripts/test-world-composition.mjs`
   - `node scripts/test-open-world.mjs`
   - `node scripts/smoke-content.mjs`
   - `node scripts/test-scene-presentation.mjs`
   - `node scripts/test-seasons-weather-festivals.mjs`
4. `npm run build`
5. **Real-Browser Visual QA**: Open the live dev server, capture screenshots in **Day Follow-Zoom**, **Night Candlelight Glow**, **New Region / NPCs**, **Job Modal**, and **Mobile Landscape**, inspect every screenshot with your own eyes, and fix any halo, clipping, overlap, or washed-out lighting before finishing.
