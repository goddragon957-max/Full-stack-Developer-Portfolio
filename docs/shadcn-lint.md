# Design lint

This project uses the real [`@shadcn/lint`](https://github.com/shadcn-ui/lint)
ESLint plugin, not a custom pattern checker. Configuration follows its
[React setup](https://github.com/shadcn-ui/lint/blob/main/docs/react.md) and
[rule policies](https://github.com/shadcn-ui/lint/blob/main/docs/rules.md).

## Commands and versions

- `npm run typecheck`: preserves the previous `tsc --noEmit` check.
- `npm run lint:design`: checks `src` with ESLint; warnings also fail.
- `npm run lint`: typecheck followed by design lint.
- `npm run test:design`: real ESLint `lintText` regression tests against this
  repository's configuration. Fixtures exist only in memory, never in `src`.
- `npm run build`: existing TypeScript/Vite production build, unchanged.

Development-only dependencies are pinned to `@shadcn/lint@0.2.0`,
`eslint@10.12.0`, and `@typescript-eslint/parser@8.71.1` in the lockfile.
Use Node `^20.19.0`, `^22.13.0`, or `>=24` for this ESLint version.
The parser supports the project's installed TypeScript 6.0.3.

## Enforced contract

| Rule | Policy |
| --- | --- |
| `no-raw-colors` | Use semantic theme colors instead of Tailwind palette colors or literal SVG icon colors. |
| `no-arbitrary-values` | Use the Tailwind scale or CSS variable references, not values such as `p-[13px]` or `bg-[#fff]`. |
| `no-restyle` | Imported local UI primitives own appearance. Consumers can place them using layout classes such as `mt-4 w-full`; use `variant`/`size` for appearance. |
| `no-inline-styles` | Reject inline appearance, literal colors hidden in CSS custom properties, and unreadable style objects. |
| `require-static-classes` | Reject unreadable class expressions on recognized UI components. |

Relative imports of `ui/*`, `components/ui/*` and `@/components/ui/*` are
recognized, including renamed imports. This setting does not add a TypeScript
alias. No `components.json` is necessary: the plugin discovers `src/styles.css`
because it imports Tailwind. Keep semantic colors in its `@theme` declaration:
`background`, `foreground`, `card`, `card-foreground`, `primary`,
`primary-foreground`, `secondary`, `secondary-foreground`, `muted`,
`muted-foreground`, `border`, `input`, `ring`, and `destructive`.
Tests verify both `./ui/button` and `../ui/button` through actual Button
fixtures, including renamed imports and layout-only classes. They also verify
all fourteen theme aliases are accepted and an undeclared color is rejected.
The `muted` alias resolves to `--muted-surface`; the legacy `--muted` variable
remains separate and is not the semantic surface color.

Within `src/components/ui/`, only `no-restyle` and `require-static-classes` are
disabled so primitives can compose styles and forward `className`. Color,
arbitrary-value and inline-style enforcement remains enabled there.

## Geometry and art boundary

The active `MossbellFarmGame.tsx` is fully included. Its only property exceptions
are `left`, `top`, `width`, `height`, `transform`, `zIndex`, `gridColumn`, and
`gridRow`, for world/camera coordinates, depth, sprite sizes and minimap cells.
This file-level exception also allows static values for these exact properties;
the upstream rule cannot distinguish coordinate calculations from HUD layout.
It does not permit inline color, padding or arbitrary Tailwind spacing.

Dynamic CSS custom properties for particles/camera motion are supported by the
upstream rule. An opaque `useMemo`/function-returned style object still fails:
expose the permitted properties in a readable object at the JSX boundary, or
use a narrowly located ESLint comment with a reviewed geometry-only reason.
Do not disable the rule for the entire game to silence these findings.

Phaser draw commands, numeric art palettes, SVG asset files and SVG strings are
not UI class sites. `CodeBarnSprite` derives `fill` dynamically from its palette;
the plugin does not inspect that dynamic expression. Literal SVG icon `fill`
and `stroke` in JSX remain checked. There is no blanket art/source-file ignore.
Existing dormant art does not need a semantic UI-token migration.

## Coverage limits

**Plain CSS declarations are not linted by this plugin.** The stylesheet supplies
theme discovery; that does not validate its selectors, colors, specificity or
layout. `scripts/test-game-ui-tokens.mjs` separately rejects raw color literals
in `src/game-ui.css` and protects inventory order and the intro/world boundary.
It is wired into `lint:design` and `test:design`; it is not coverage supplied by
`@shadcn/lint`, nor a general-purpose CSS linter.
Existing game CSS class names remain valid on native HTML elements.
`no-unknown-classes` is intentionally not enabled during this mixed CSS/Tailwind
setup. Unknown custom classes on imported UI primitives still fail `no-restyle`;
do not pass a legacy appearance class to Button just to bypass its variants.

Only recognized class sites and JSX styles are inspected, not every source
string. Browser checks and CSS review are still necessary for visual behavior.
Run `npm run lint` and `npm run test:design` after UI changes; keep real findings
visible while parallel UI work is underway.

## Game UI revision

- Shared Button `control` variants own a small, explicit set of game hooks
  (menu, bag, category, quick tool, direction, interact). Consumers choose
  those product roles and semantic variants rather than overriding appearance.
- The active game uses a light neutral surface and moss-green selection token.
  Intro artwork, sprite assets, movement timing, saves and E-only dialogue are unchanged.
- Inventory puts categories, items and the selected item's description first.
  Gold/time/weather remain compact and visible. Tools and route details are
  in an explicitly labeled disclosure; all six tools and both seed groups remain.
- HUD controls yield while the menu is open so the close button is not occluded.
- `scripts/test-browser-ui-design.mjs` exercises all six menu tabs and all four
  inventory categories on desktop, landscape and portrait using actual inputs.
  Run it with the existing `PLAYWRIGHT_MODULE_PATH` environment setting.
- Final evidence is stored in `.omx/state/shadcn-game-ui/`; browser emulation
  does not claim physical-device or human artwork approval.

## Verification — 2026-10-06

- `npm run lint`: typecheck, actual shadcn rules and the separate CSS token guard pass.
- `npm run test:design`: 29 actual ESLint cases plus the CSS/order guard pass.
- `npm test` and `npm run build`: pass. On this Windows host, `python` initially
  resolved to a non-working launcher; the test process used the installed bundled
  Python 3.12.14 directory first on PATH. No system Python setting was changed.
- UI browser checks: 1440×900, 844×390, 568×256 and 390×844 pass, with no errors.
- Existing lifecycle suite: 20 checks pass, including 480×320, 768×1024, held
  input, focus restoration, orientation changes and dialogue input gating.
- Expanded desktop and mobile play: first quest, three harvests, a new plot,
  building return, save reload, origin isolation and quiet automatic days pass.
- Independent source review: no actionable findings; type diagnostics clean.
- Source assets and domain modules were not changed. Physical devices, Safari
  and actual assistive-technology validation are not established by these tests.
  The existing Vite large-chunk advisory remains.
