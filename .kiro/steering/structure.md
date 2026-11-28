# Structure

## Layout

```
src/main.ts            startup wiring only, no logic
src/config/            schema, Gate and layer entries, validation (all stop data and copy)
src/core/              color, math, rng, theme, motion, active-stop, ticker,
                       scroll, pointer, depth, debug
src/gfx/               atmosphere (OGL + GLSL) and particles (2D canvas)
src/ui/                render (sections), layer-shell (pins), gate, hud
src/layers/            types (layer contract), registry, fallback
src/layers/<id>/       one folder per sin: index.ts, <id>.css, <id>.math.ts,
                       <id>.math.test.ts, <id>.e2e.ts
src/audio/             bus (cues), engine and voices (Web Audio)
src/styles/            fonts, tokens, base, typography, layers, hud, gate, atmosphere
tests/e2e/             cross-cutting Playwright specs and helpers.ts
tests/capture/         screenshot capture spec
scripts/               size budget (Node)
docs/verification/     Claude's reports (never shipped)
.kiro/specs/seven-sins-descent/   brief, requirements, design, tasks, crew plan, verification guide
```

`<id>` is one of `pride`, `greed`, `lust`, `envy`, `gluttony`, `wrath`, `sloth`.
The registry discovers layer folders on its own; adding one needs no shared
edit.

## Import rules

- `main.ts` wires modules together and holds no logic.
- `config/` imports only `core/color` (for contrast checks).
- `core/` and `gfx/` never import `ui/` or `layers/`.
- A layer folder imports only `layers/types`, `config/schema` (types),
  `core/math`, `core/depth` (`damp`) and `gsap`. Never another layer, `ui/`, or
  `main.ts`. Everything else comes through its `LayerContext`.
- Layers reach audio only through `ctx.audio.cue`.
- Exception for tests in a layer folder: `<id>.math.test.ts` may import
  `vitest`, and `<id>.e2e.ts` may import `@playwright/test` and
  `tests/e2e/helpers.ts`.

## Naming

- Files are kebab-case. Unit tests sit next to the code as `*.test.ts`; layer
  end-to-end specs are `<id>.e2e.ts`; cross-cutting specs are
  `tests/e2e/*.spec.ts`.
- Stop ids: `surface`, `pride`, `greed`, `lust`, `envy`, `gluttony`, `wrath`,
  `sloth`. Section id = stop id; heading id = `<id>-title`; instruction id =
  `<id>-hint`.
- CSS: shared classes use `block__element` (`layer__title`). Layer CSS lives
  only under `[data-stop="<id>"]`. Tokens: `--c-*` on the root (active stop),
  `--s-*` on each section, `--v-*` and `--s-v-*` for the typography voice.
- Test selectors: `data-test="kebab-name"`.

## Where changes go

- Stop data or copy: `src/config/` (written in Task 2; later changes go
  through the lead).
- A layer's behavior: `src/layers/<id>/` only.
- Shared visuals: `src/gfx/`. Scroll, motion, theme and HUD math: `src/core/`.
  DOM builders: `src/ui/`.
- Screenshots: `artifacts/screenshots/` (git-ignored, uploaded by CI).
