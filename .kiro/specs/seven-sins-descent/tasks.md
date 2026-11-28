# Implementation Plan

How to use this plan:

- One task is one pull request titled `Task N: <title>`. Its tests and its demo
  must pass before the PR is opened. Requirements references point to
  `requirements.md`; section references (Â§) point to `design.md`.
- **Owns** lists the paths the task may create or change. The only other edit
  allowed is ticking the task's own checkbox in this file. Tasks in Phase 3 and
  Phase 4 run in parallel, so their Owns lists never overlap.
- **Budget** is agent time for KiroCrew (`budget: <N>m`). Total: 1,745 minutes
  (about 29 hours).
- Work in your own clone of `nhatphanhk/hell`, never in another session's
  folder.
- No new dependency after Task 1 without the lead's approval. Every task keeps
  `npm run verify` green.

## Phase 1: Architecture bootstrap, tokens and theming, typography, centralized config

- [x] 1. Walking skeleton: tooling, CI and deploy
  - Objective: an empty but deployable app with every check wired, so later tasks only add code and tests.
  - Guidance: Node 22.13 or a later 22.x, 24.x or 26.x release; add `"engines": { "node": "^22.13.0 || ^24.0.0 || >=26.0.0" }`. Install exactly the Â§2.2 versions with `--save-exact` (runtime: `gsap`, `lenis`, `ogl`, the three `@fontsource-variable/*` fonts; dev: `vite`, `typescript`, `vitest`, `happy-dom`, `@playwright/test`, `@axe-core/playwright`, `eslint`, `typescript-eslint`). Create the scripts in Â§19 exactly, `vite.config.ts` (with `BASE_PATH` and the Vitest include), `playwright.config.ts` (projects `desktop` and `mobile`, `testMatch`, `webServer`), `playwright.capture.config.ts` plus `tests/capture/capture.spec.ts` (captures the page for now), `tsconfig.json`, `eslint.config.js`, `.gitignore`, and `.github/workflows/ci.yml` with the `verify` and `deploy` jobs from Â§19. Write `scripts/size-budget.mjs` (pure `evaluateBudgets(measured, limits)`) and `scripts/size.mjs` (walks `dist/`, gzips JS, sums `.woff2`, lists raster files, exits 1 on any breach). `index.html` has `lang="en"`, the title, a meta description, `<noscript>` text, and loads `src/main.ts`, which renders a placeholder heading. Add `public/favicon.svg`, replace the one-line `README.md` with a stub (run, build, deploy), keep the repository's existing MIT `LICENSE` unchanged, and create `tests/e2e/helpers.ts` with `axeScan` and `countAudioContexts`.
  - Tests: `scripts/size-budget.test.ts` (under, at and over each limit; a raster file fails); `tests/e2e/smoke.spec.ts` (page loads in both projects, the heading is visible, no console errors, `axeScan` clean).
  - Demo: `npm ci && npm run dev` shows the placeholder; `npm run verify` passes; the PR's CI run is green and uploads the report and screenshot artifacts.
  - Depends on: none.
  - Owns: `package.json`, `package-lock.json`, `tsconfig.json`, `vite.config.ts`, `playwright.config.ts`, `playwright.capture.config.ts`, `eslint.config.js`, `.gitignore`, `.github/**`, `scripts/**`, `index.html`, `public/**`, `src/main.ts`, `src/env.d.ts`, `tests/e2e/smoke.spec.ts`, `tests/e2e/helpers.ts`, `tests/capture/**`, `README.md`, `LICENSE`.
  - Budget: 60m.
  - _Requirements: 18.5, 19.1, 19.2, 19.3, 19.4, 19.5, 19.6_

- [x] 2. Centralized config and the static descent
  - Objective: all 8 stops rendered from one validated config as a plain, readable page.
  - Guidance: write `src/config/schema.ts`, `surface.ts`, `layers.ts` and `validate.ts` exactly as Â§5, with every value from Â§5.2 and every string from Â§9. Before committing, check each epigraph and the return line against Longfellow's text on Project Gutenberg (or Wikisource's transcription of the 1867 translation if Gutenberg is down), and Pride's inscription against a Vulgate text of Ecclesiasticus 10:15; correct any wording that differs (keep the references) and say in the PR what changed. If no source is reachable, keep the wording, list every unchecked line in the PR, and continue. Add `src/core/color.ts` (hex parse, mix, relative luminance, contrast ratio) and `src/core/math.ts` (`clamp`, `lerp`, `smoothstep`, `mapRange`). `src/ui/render.ts` builds the Gate (Â§10.1 markup, CTA as `<a href="#pride">`), the 7 sections (Â§8.1 markup, with section tokens inline as `--s-*` from `tokensFor(stop)` in a new `src/core/theme.ts`, the reading text from Â§9 and the instruction line), and the footer. `src/styles/layers.css` gives sections a readable static layout. `main.ts` calls `validateStops` then `render`.
  - Tests: `src/config/validate.test.ts` (real config passes; one mutated config per rule in Â§5.3 throws with the right stop id and field); `src/core/theme.test.ts` (`tokensFor` output for each stop matches its config); `src/core/color.test.ts` (known contrast pairs, e.g. black on white is 21); `src/core/math.test.ts`; `tests/e2e/descent.spec.ts` (8 sections in order with the right ids, headings, kickers, epigraph sources and reading text; one `h1`, seven `h2`; every hint id exists).
  - Demo: `npm run dev` shows the full descent as a static, scrollable page with each stop's text; `#greed` in the URL jumps there natively.
  - Depends on: 1.
  - Owns: `src/config/**`, `src/core/color.ts`, `src/core/color.test.ts`, `src/core/math.ts`, `src/core/math.test.ts`, `src/core/theme.ts`, `src/core/theme.test.ts`, `src/ui/render.ts`, `src/styles/layers.css`, `src/main.ts`, `tests/e2e/descent.spec.ts`.
  - Budget: 75m.
  - _Requirements: 1.1, 2.4, 4.1, 4.2, 4.3, 6.1, 16.1, 16.4, 16.5_

- [x] 3. Design tokens, theming, typography and motion mode
  - Objective: every stop looks and reads like itself, the page theme follows the active stop, and the motion mode exists.
  - Guidance: extend `src/core/theme.ts` to all of Â§7.6 (root application, `CSS.registerProperty` for color tokens, 1.2 s transition, `setMotion`); `src/core/motion.ts` (Â§7.1); `src/core/active-stop.ts` (Â§3.4, Â§7.4). Styles: `src/styles/fonts.css` (latin-only `@font-face` from the Fontsource `files/` folders, `font-display: swap`, Â§16), `tokens.css` (spacing, z-index layers, easings), `base.css` (reset, body uses root tokens, focus ring Â§7.6, `.visually-hidden`, skip-link style, no `cursor: none`), `typography.css` (heading and body use `--s-v-*` voice tokens). Wire into `main.ts`: create motion and theme, apply the theme on active-stop change.
  - Tests: `src/core/theme.test.ts` (tokens for each stop match the config; reduced motion disables the transition); `src/core/motion.test.ts` (`resolveMotion` truth table; override wins; OS change applies without override); `tests/e2e/theme.spec.ts` (scrolling to each stop sets the root `--c-bg` to that stop's `bg` after the transition; `data-motion` follows `emulateMedia`; fonts load from the same origin only; headings use the configured family and weight).
  - Demo: scroll the static page and watch the background and accent color glide to each stop's palette; toggle the OS reduced-motion setting and the change becomes instant without a reload.
  - Depends on: 2.
  - Owns: `src/core/theme.ts`, `src/core/theme.test.ts`, `src/core/motion.ts`, `src/core/motion.test.ts`, `src/core/active-stop.ts`, `src/styles/fonts.css`, `src/styles/tokens.css`, `src/styles/base.css`, `src/styles/typography.css`, `src/main.ts`, `tests/e2e/theme.spec.ts`.
  - Budget: 75m.
  - _Requirements: 1.4, 5.1, 5.2, 5.3, 5.4, 5.5, 15.1, 15.4_

## Phase 2: Persistent Depth HUD, Entry Gate, base layer transition choreography

- [ ] 4. Scroll engine and shared choreography
  - Objective: the continuous, pinned, reversible descent, with a calm native-scroll version in reduced motion.
  - Guidance: `src/core/ticker.ts` (Â§7.2), `src/core/pointer.ts` (Â§7.7), `src/core/scroll.ts` (Â§7.3, including `scrollToStop`, `setSmoothing`, `rebuild`, resize restore), `src/ui/choreography.math.ts` (`stageOf`, `jumpDuration`), `src/ui/layer-shell.ts` (Â§8.2 pins, stage timelines and the Gate's exit). Register `ScrollTrigger` and `SplitText` once in `main.ts`. On motion change call `scroll.rebuild()`. Create `src/core/debug.ts` with `parseFlags` (the `test` and `break` flags for now), the full `InfernoTestApi` interface from Â§7.8 (later members optional), and `exposeTestApi(api)`; `main.ts` exposes `ready`, `scrollToStop`, `activeStop`, `readingPoint` and `motion` on `window.__inferno` when `?debug=test` is set, and later tasks fill in their members there. Extend `tests/e2e/helpers.ts` with `gotoStop(page, id, { motion })` and `sampleStyle(locator, prop, ms)` as described in Â§18; every later e2e spec uses them.
  - Tests: `src/core/debug.test.ts` (flag parsing); `tests/e2e/scroll.spec.ts` uses `gotoStop` and `sampleStyle`, which proves both helpers; `src/ui/choreography.math.test.ts` (`stageOf` boundaries 0.2 and 0.8; `jumpDuration` for 0, 1, 4 and 7 stops = 0, 0.9, 1.8, 2.7 s, never above 3); `tests/e2e/scroll.spec.ts` (full motion: each layer stage becomes `position: fixed` while pinned and the header opacity rises across progress 0â€“0.2 and returns when scrolling back; reduced motion: no pin spacers exist and no element has a scroll-driven transform; resizing keeps the active stop; keyboard Page Down and `#envy` anchors still move the page).
  - Demo: wheel down and each layer pins, reveals, holds and dissolves; scroll up and it rewinds; with reduced motion the page scrolls natively.
  - Depends on: 3.
  - Owns: `src/core/ticker.ts`, `src/core/pointer.ts`, `src/core/scroll.ts`, `src/core/debug.ts`, `src/core/debug.test.ts`, `src/ui/choreography.math.ts`, `src/ui/choreography.math.test.ts`, `src/ui/layer-shell.ts`, `src/styles/layers.css`, `src/main.ts`, `tests/e2e/scroll.spec.ts`, `tests/e2e/helpers.ts`.
  - Budget: 130m.
  - _Requirements: 6.2, 6.4, 6.5, 15.3, 15.4, 17.4, 17.5, 18.2_

- [ ] 5. Depth HUD and layer navigation
  - Objective: the fixed HUD with live readings, the depth rail and mobile menu, jumps with focus, hash deep links, announcements and the motion toggle.
  - Guidance: `src/core/depth.ts` (Â§7.5). `src/ui/hud.ts` builds the skip link and the Â§10.2 markup itself (inserted before `main`), reads `STOPS`, updates on the ticker with damping, writes text only on change, sets `aria-current`, debounces stop announcements, exposes `announce(message)` for immediate announcements from other modules, writes the hash with `replaceState`, applies the initial hash after `ready`, and owns the "Reduce motion" toggle. `src/styles/hud.css` covers both layouts (rail at 600 px and up, top bar and menu below); the thermometer and rail scales come from the first and last stops in `STOPS`, not literals. Use `scroll.setSmoothing` from the active stop's config. Add `hud()` to `window.__inferno`. Extend `tests/capture/capture.spec.ts` to write `artifacts/screenshots/<project>/<stop>-<motion>.png` for all 8 stops in both motion modes, so every later task and phase review has per-stop screenshots.
  - Tests: `src/core/depth.test.ts` (interpolation at, between and beyond reading points; formatting `0 m`, `1,332 m`, `4,662 m`, `18 Â°C`, `666 Â°C`; `damp` with tau 0 returns the target and converges otherwise); `tests/e2e/hud.spec.ts` (at each reading point the HUD shows the exact values; links have `aria-current` on the active stop; clicking Wrath lands there and focuses `#wrath-title`; `/#gluttony` opens at Gluttony and `/#nowhere` at the Gate; the hash follows scrolling; below 600 px the menu toggles `aria-expanded` and Escape returns focus; the motion toggle flips `aria-pressed` and `data-motion`; one announcement after a fast scroll across several stops).
  - Demo: scroll and watch depth and temperature climb and settle exactly on each stop; jump from the rail; share a `#sloth` link; `npm run capture` writes 32 screenshots (8 stops Ã— 2 motion modes Ã— 2 projects).
  - Depends on: 4.
  - Owns: `src/core/depth.ts`, `src/core/depth.test.ts`, `src/ui/hud.ts`, `src/styles/hud.css`, `src/main.ts`, `tests/e2e/hud.spec.ts`, `tests/capture/**`.
  - Budget: 100m.
  - _Requirements: 2.1, 2.2, 2.3, 2.5, 2.6, 3.1, 3.2, 3.3, 3.4, 3.5, 15.2, 16.2, 17.1, 17.2_

- [ ] 6. Atmosphere shader and fallback
  - Objective: the shared WebGL air that blends from stop to stop, a static frame in reduced motion, and a CSS fallback that keeps everything usable.
  - Guidance: extend `src/core/debug.ts` to all of Â§7.8 (the `fps` and `nogl` flags and the `?debug=fps` overlay). `src/gfx/atmosphere.ts` creates its own canvas and implements Â§12.1 (render scale, DPR caps, uniforms, `pulse`, visibility pause, context loss with the 2 s restore window, `?nogl`). `atmosphere.vert.glsl` and `atmosphere.frag.glsl` per Â§12.1. `atmosphere.math.ts` holds `blendStops` and the Â§8.3 smoothstep curve. `src/styles/atmosphere.css` holds canvas and fallback styles. Wire into `main.ts` and the ticker, and add `atmosphere()` stats to `window.__inferno` (Â§7.8).
  - Tests: `src/gfx/atmosphere.math.test.ts` (t = 0 and 1 return the stops' values; the curve is monotonic; colors mix in linear space); `src/core/debug.test.ts` (adds the `fps` and `nogl` flags); `tests/e2e/atmosphere.spec.ts` (`?nogl` shows the fallback and hides the canvas; the canvas is `aria-hidden`; in reduced motion two screenshots 1 s apart are identical; `?debug=fps` shows the overlay; stops remain usable with `?nogl`).
  - Demo: scroll from the Gate to Sloth and watch smoke turn to heat and then frost; open `/?nogl` and the page still works with gradients.
  - Depends on: 5.
  - Owns: `src/core/debug.ts`, `src/core/debug.test.ts`, `src/gfx/atmosphere.ts`, `src/gfx/atmosphere.vert.glsl`, `src/gfx/atmosphere.frag.glsl`, `src/gfx/atmosphere.math.ts`, `src/gfx/atmosphere.math.test.ts`, `src/styles/atmosphere.css`, `src/main.ts`, `tests/e2e/atmosphere.spec.ts`.
  - Budget: 120m.
  - _Requirements: 6.3, 15.3, 16.3, 18.3, 18.4, 18.7_

- [ ] 7. Particles and the Entry Gate
  - Objective: embers and per-stop particles, and the finished Gate with its flicker-in title, CTA, scroll cue and the `ascend` path back to it.
  - Guidance: `src/core/rng.ts` (mulberry32). `src/gfx/particles.ts` creates its own canvas and implements Â§12.2 (pool, caps, kinds, `burst`, kind change on active stop, still field in reduced motion, time scale from the ticker). `particles.math.ts` holds `capFor(device)` and spawn timing. `src/ui/gate.ts` implements Â§10.1 (SplitText flicker at most 3 times per second, CTA click/Enter/Space, scroll cue below 10% of the viewport height, `ascend()` with the return line). `src/styles/gate.css`. Wire into `main.ts`, and add `particles()` stats and `ascend` to `window.__inferno` (Â§7.8).
  - Tests: `src/gfx/particles.math.test.ts` (caps 160 / 60, halved on low power; a burst never exceeds free slots); `src/core/rng.test.ts` (same seed, same sequence); `tests/e2e/gate.spec.ts` (Gate content from Â§9; clicking and pressing Enter on Begin Descent both land at Pride and focus `#pride-title`; the scroll cue hides after scrolling; reduced motion jumps instantly; the particle canvas is `aria-hidden`; `__inferno` exposes `ascend` for the Sloth task's tests).
  - Demo: load the page: smoke, rising embers, a flickering title; press Begin Descent and fall to Pride.
  - Depends on: 6.
  - Owns: `src/core/rng.ts`, `src/core/rng.test.ts`, `src/gfx/particles.ts`, `src/gfx/particles.math.ts`, `src/gfx/particles.math.test.ts`, `src/ui/gate.ts`, `src/styles/gate.css`, `src/main.ts`, `tests/e2e/gate.spec.ts`.
  - Budget: 90m.
  - _Requirements: 1.1, 1.2, 1.3, 1.5, 1.6, 18.6_

- [ ] 8. Layer contract, registry and cue bus
  - Objective: the plug-in point for the seven showcases, with fault isolation, so Phase 3 and 4 tasks touch only their own folders.
  - Guidance: `src/layers/types.ts` exactly as Â§6.1. `src/layers/registry.ts` per Â§6.3 (glob discovery, mounting, `enter`/`leave` on active-stop change, `update` for the active stop and its neighbors from the ticker, `try/catch` isolation, `?break=<id>`, `remountAll` on motion change). It builds each `LayerContext` from the real services: pointer, motion, device, `atmosphere.pulse`, `particles.burst`, the cue bus, `ticker.setScale`, `scroll.scrollToStop`, `gate.ascend`, the HUD announcer, a per-layer seeded rng, and `gsap.context`. `src/layers/fallback.ts` and `fallback.css` per Â§6.4. `src/audio/bus.ts` per Â§13 (cues dropped until a sink attaches). Wire into `main.ts`.
  - Tests: `src/layers/registry.test.ts` (happy-dom: a fake module is mounted and receives `enter`/`leave`; only the active stop and its neighbors get `update`; a throwing module is replaced by the fallback and the others keep updating; a module whose id does not match its folder counts as missing); `tests/e2e/registry.spec.ts` (every layer slot has `data-module-state` of `mounted` or `fallback` and shows either `[data-layer-module="<id>"]` or the sigil; `?break=pride` shows the sigil in Pride while Greed's slot is unchanged and the page still scrolls).
  - Demo: every layer shows a slowly turning sealed sigil; `/?break=greed` proves one broken layer cannot break the descent.
  - Depends on: 7.
  - Owns: `src/layers/types.ts`, `src/layers/registry.ts`, `src/layers/registry.test.ts`, `src/layers/fallback.ts`, `src/layers/fallback.css`, `src/audio/bus.ts`, `src/main.ts`, `tests/e2e/registry.spec.ts`.
  - Budget: 75m.
  - _Requirements: 4.4, 4.5, 18.2_

## Phase 3: Signature interactive showcases for Layers 1â€“4

Tasks 9â€“16 form one parallel pool (at most 3 at a time). Phase 4 tasks may
start before gate P3 is approved; that is deliberate, so the pool stays full.
P3 and P4 both block Phase 5. Each layer task
creates only `src/layers/<id>/`: `index.ts` (default export via `defineLayer`),
`<id>.css` (every selector under `[data-stop="<id>"]`), `<id>.math.ts`,
`<id>.math.test.ts` and `<id>.e2e.ts`. It uses only `LayerContext` services,
reads strings from `copy.showcase`, and follows the module rules in Â§6.1. Every
layer e2e spec covers desktop mouse, the `mobile` project's tap variant,
keyboard, reduced motion, and an `axeScan` of its stop in both motion modes.

- [ ] 9. Pride: the Mirror
  - Objective: Layer 1's perspective-reactive Mirror with the cursor-tracking golden spotlight, per Â§11.1.
  - Guidance: build the mirror, frame, sheen, spotlight and masked inscription in the slot; tilt and spotlight with the Â§11.1 constants; tap placement and idle drift on coarse pointers; focus reveal with the `chime` cue; reduced-motion variant.
  - Tests: `pride.math.test.ts` (`tiltFor` clamps to Â±12Â° for inputs beyond Â±1; `sheenFor` opposes `nx`; `driftPath` stays within Â±1); `pride.e2e.ts` (mouse at the mirror's right edge gives `--tilt-y` close to +12Â° and never more; the spotlight follows the mouse; focus sets `data-reveal="full"` and the inscription is in the accessibility tree; mobile tap moves the spotlight and 3 s idle starts the drift; reduced motion has no tilt and a centered spotlight; axe clean).
  - Demo: move across the mirror and watch it lean toward you while the gold light reveals the Latin inscription.
  - Depends on: 8.
  - Owns: `src/layers/pride/**`.
  - Budget: 90m.
  - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 15.5, 16.5, 17.3_

- [ ] 10. Greed: the magnet
  - Objective: Layer 2's magnetic CTA with escalating hoard, sparks and collapse, per Â§11.2.
  - Guidance: magnet pull within 160 px (button 35%, label 55%) with the elastic return; `nextGreed` levels 1â€“7 and the collapse on the 8th activation; sparks via `ctx.particles.burst`; `coin` and `collapse` cues; announcements via `ctx.announce`; no pull on coarse pointers; reduced-motion variant.
  - Tests: `greed.math.test.ts` (`magnetOffset` zero at and beyond 160 px and exact factors inside; `nextGreed` sequence 1â€¦7 then 0; `hoardFor` gives 1, 3, 7, 15, 31, 63, 127); `greed.e2e.ts` (mouse 100 px from center moves the button about 35 px; 7 clicks show 127 coins and `data-level="7"`, the 8th shows 0; Enter and Space each activate; the live region announces the hoard; mobile tap activates with no pull; reduced motion keeps the button still while the counter climbs; axe clean).
  - Demo: approach the button and it leans into your cursor; click seven times for a shower of gold, then once more to lose it all.
  - Depends on: 8.
  - Owns: `src/layers/greed/**`.
  - Budget: 75m.
  - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 15.5, 16.5, 17.3_

- [ ] 11. Lust: aura and glass
  - Objective: Layer 3's trailing 3-ring aura and morphing, bending glass panes, per Â§11.3.
  - Guidance: frame-rate-independent ring trails; pane morph timelines; bend within 200 px up to 24 px; tap and focus targets; idle orbit after 3 s; `lust--flat` fallback without `backdrop-filter` or on low-power devices; `glass` cue at most once per 600 ms; reduced-motion variant.
  - Tests: `lust.math.test.ts` (`followFactor` half steps equal a full step; `bendOffset` is 0 beyond 200 px, at most 24 px and monotonic; `orbit` radius and period); `lust.e2e.ts` (after a mouse move, ring 0 is closer to the pointer than ring 2; a pane 50 px from the pointer bends between 0 and 24 px; focusing a pane moves the aura target; forcing `CSS.supports` false in an init script applies `lust--flat`; reduced motion keeps the aura centered and the panes still; axe clean).
  - Demo: drift the cursor and the aura follows like a slow tide while the glass melts toward it.
  - Depends on: 8.
  - Owns: `src/layers/lust/**`.
  - Budget: 90m.
  - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 9.6, 15.5, 16.5, 17.3_

- [ ] 12. Envy: the watchers
  - Objective: Layer 4's eyes that track the cursor and cards that covet each other's focus, per Â§11.4.
  - Guidance: 5 SVG eyes with clamped pupils; 4 focusable cards; covet on hover or focus (lean 6Â°, move 40% of the glow); blinks every 2â€“6 s from `ctx.rng`; the mimic ring mirroring the pointer across the stage's vertical center (fine pointer, full motion only); last-tap tracking on touch; `blink` cue at most once per second; reduced-motion variant.
  - Tests: `envy.math.test.ts` (`pupilOffset` never beyond 35% of the radius; `covet` conserves the total and moves 40%; edge cards; `nextBlinkDelay` in [2, 6]; `mirrorX`); `envy.e2e.ts` (pupils shift toward the mouse; focusing card 2 sets `data-lean` on cards 1 and 3 and lowers card 2's `data-glow` by 40%; with the mouse 200 px left of center, the mimic settles about 200 px right of center; mobile tap retargets the pupils and shows no mimic; reduced motion has no blink, no lean and no mimic; axe clean).
  - Demo: every eye follows you, a ghost copies your cursor from the other side, and hovering a card makes its neighbors lean in to steal its light.
  - Depends on: 8.
  - Owns: `src/layers/envy/**`.
  - Budget: 90m.
  - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.5, 10.6, 10.7, 15.5, 16.5, 17.3_

## Phase 4: Signature interactive showcases for Layers 5â€“7 and the optional ambient audio toggle

These tasks join the same pool as Phase 3. Only Task 16 may edit `src/main.ts`,
`src/ui/hud.ts` or `src/styles/hud.css` while the pool runs.

- [ ] 13. Gluttony: the feast
  - Objective: Layer 5's tiles that swell, displace and swallow their neighbors, per Â§11.5.
  - Guidance: 5 dish buttons in a fixed-width flex row; growth 1 â†’ 4 shares over 2.5 s on hover or focus with `aria-expanded`; gulp the nearest neighbor to 0.25 share with its label faded but readable; relax over 0.8 s; vertical column with tap toggling below 600 px or on coarse pointers; crumb burst and `gulp` cue; reduced-motion variant.
  - Tests: `gluttony.math.test.ts` (`sharesAt` endpoints and monotonic; `gulpTarget` edges; `rowShares`); `gluttony.e2e.ts` (hovering a dish for 2.6 s gives it `data-share="4.00"` and its neighbor `data-gulped`, with the row width unchanged; the gulped label still has an accessible name; leaving relaxes to 1; mobile stacks vertically and toggles on tap; reduced motion applies instantly; axe clean).
  - Demo: rest the cursor on Honey and watch it grow until it swallows Marrow.
  - Depends on: 8.
  - Owns: `src/layers/gluttony/**`.
  - Budget: 75m.
  - _Requirements: 11.1, 11.2, 11.3, 11.4, 11.5, 11.6, 15.5, 16.5, 17.3_

- [ ] 14. Wrath: strike and fracture
  - Objective: Layer 6's heat distortion, micro screen-shake and cooling fractures, safely rate-limited, per Â§11.6.
  - Guidance: heat-haze filter on the section heading; strikes from click, tap and the Strike button; shake only `ctx.frame` (â‰¤ 300 ms, â‰¤ 8 px); fracture paths with draw, cooling and fade (2.6 s); at most 3 strikes per second and 8 fractures; local `atmosphere.pulse(0.12)`; ember bursts and `strike` cue; reduced-motion variant.
  - Tests: `wrath.math.test.ts` (rate limiter; fracture bounds and counts; shake amplitude and duration); `wrath.e2e.ts` (one click adds one `[data-test="fracture"]` that is gone after 3 s; 10 clicks within 1 s register 3 strikes; never more than 8 fractures; Enter on Strike strikes near the center; sampled `ctx.frame` transforms stay within 8 px and settle by 300 ms; reduced motion has no frame transform and no haze; axe clean).
  - Demo: hammer the stage and watch white-hot cracks cool to ash while the screen jolts.
  - Depends on: 8.
  - Owns: `src/layers/wrath/**`.
  - Budget: 90m.
  - _Requirements: 12.1, 12.2, 12.3, 12.4, 12.5, 12.6, 15.5, 16.5, 17.3_

- [ ] 15. Sloth: frozen weight, Rest and Ascend
  - Objective: Layer 7's over-damped shards, slow-fading type, Rest/Wake, and Ascend Back to Surface, per Â§11.7.
  - Guidance: spring integration with `K = 6`, `C = 7` in steps of at most 1/120 s; word fade-in over 5 s on `enter`; idle lament fade to 30% after 8 s; Rest via `ctx.time.setScale(0.25)` with the Wake relabel and restore on Wake, scroll or `leave`; Ascend via `ctx.navigation.ascend()`; `rest`, `wake` cues (`ascend` is cued by the Gate); reduced-motion variant. Confirm that the core applies Sloth's HUD damping and scroll smoothing from the config.
  - Tests: `sloth.math.test.ts` (no overshoot; settle time at least 2 s; over-damped check); `sloth.e2e.ts` (a shard's sampled position approaches the pointer without passing it and is still moving after 1.5 s; heading words reach full opacity by 5.5 s; 11 s after the last input the lament is below 50% opacity, and it recovers on mouse move; Rest relabels to Wake and sets `data-resting`; Ascend reaches the Gate, the HUD reads 0 m and 18 Â°C, focus is on `#surface-title` and the return line is visible; while Sloth is active the HUD lags behind a quick scroll; reduced motion keeps shards still and Ascend instant; axe clean).
  - Demo: the ice creeps after your cursor; press Rest and the world nearly stops; press Ascend and climb back to the stars.
  - Depends on: 8.
  - Owns: `src/layers/sloth/**`.
  - Budget: 90m.
  - _Requirements: 13.1, 13.2, 13.3, 13.4, 13.5, 13.6, 13.7, 13.8, 15.5, 16.5, 17.3_

- [ ] 16. Procedural audio engine and Sound toggle
  - Objective: the optional, muted-by-default soundscape of Â§13.
  - Guidance: `src/audio/engine.ts` (lazy `AudioContext` in the toggle's click handler, the Â§13 graph with the limiter and the clipper ahead of the 0.126 master, drone crossfade on active-stop change, cue playback, visibility suspend and resume, unsupported state, rejected `resume()`); `src/audio/voices.ts` (drone and cue recipes, noise from `rng`), written so the same graph builder accepts an `OfflineAudioContext`; attach the engine to the cue bus in `main.ts`; add the Sound toggle to the HUD controls in `hud.ts` and `hud.css`; add `measureAudioPeak()` to `window.__inferno` (Â§7.8, Â§13). Never store the sound state.
  - Tests: `src/audio/engine.test.ts` (fake `AudioContext`: none before enable; exactly one after; every source reaches the destination only through limiter â†’ clipper â†’ master; clipper curve `[-1, 1]`; master gain at most 0.126; a stop change schedules 2 s ramps; cues are ignored while off; hidden suspends; visible resumes only when on; unsupported reports disabled); `tests/e2e/audio.spec.ts` (`measureAudioPeak()` returns at most 0.126 for the worst case; zero `AudioContext` instances after loading and scrolling the whole descent; the toggle creates one and sets `aria-pressed="true"`; turning it off sets `false`; after a reload it is off again; no request is for an audio file; with `AudioContext` removed by an init script the toggle is disabled and reads "Sound unavailable").
  - Demo: turn on Sound at the Gate and hear the drone deepen as you descend; Greed's coins ring higher with each level.
  - Depends on: 8.
  - Owns: `src/audio/**`, `src/ui/hud.ts`, `src/styles/hud.css`, `src/main.ts`, `tests/e2e/audio.spec.ts`.
  - Budget: 120m.
  - _Requirements: 14.1, 14.2, 14.3, 14.4, 14.5, 14.6, 14.7_

## Phase 5: Cross-layer visual blending, responsive tuning, performance optimization

Phase 5 tasks run one at a time and may edit any file their objective needs.

- [ ] 17. Cross-layer visual blending
  - Objective: the seams between layers feel like one continuous fall.
  - Guidance: tune the Â§8.3 blend curve per boundary (keep it continuous and monotonic); add a velocity-driven `streak` particle kind for fast travel (within the caps); a vignette pulse of at most 0.15 at each section boundary; a light digit flicker in the HUD while travelling, with no color flash; check that every entry and exit stage reads well over the new atmosphere. Nothing in this task runs in reduced motion. Record desktop fps per stop before and after in the PR.
  - Tests: update `src/gfx/atmosphere.math.test.ts` (endpoints and monotonic curve); `tests/e2e/transitions.spec.ts` (screenshots sampled at 10 per second while scrolling across the Lustâ†’Envy and Gluttonyâ†’Wrathâ†’Sloth boundaries; the mean relative luminance never changes by 0.1 or more more than 3 times in any second; reduced motion shows no streaks).
  - Demo: fall from the Gate to Sloth in one long scroll and see no hard cuts.
  - Depends on: 9, 10, 11, 12, 13, 14, 15, 16.
  - Owns: `src/gfx/**`, `src/core/**`, `src/ui/**`, `src/styles/**`, `tests/e2e/transitions.spec.ts`.
  - Budget: 90m.
  - _Requirements: 6.2, 6.3, 12.5, 18.1_

- [ ] 18. Responsive and accessibility tuning
  - Objective: every stop works at 360, 390, 820 and 1440 px, on touch, by keyboard and with a screen reader.
  - Guidance: walk every stop at those widths in both motion modes and fix overflow, target sizes, stacking and `svh` issues; do a full Tab walk from the skip link to Ascend; check 200% zoom; check that every showcase control has `aria-describedby`; confirm vertical swipes always scroll on touch; spot-check with a screen reader and list what was checked in the PR.
  - Tests: `tests/e2e/responsive.spec.ts` (at each width and stop: `scrollWidth <= innerWidth`, the HUD is visible, interactive elements are at least 44 Ã— 44 px in the mobile project); `tests/e2e/a11y.spec.ts` (`axeScan` on every stop in both projects and both motion modes; the Tab walk reaches every showcase control in order and is never stuck; the skip link is first; exactly one `h1`; no element computes `cursor: none`).
  - Demo: the whole descent on a phone-sized viewport, then the whole descent with only the keyboard.
  - Depends on: 17.
  - Owns: `src/**`, `tests/e2e/responsive.spec.ts`, `tests/e2e/a11y.spec.ts`.
  - Budget: 90m.
  - _Requirements: 16.1, 16.2, 16.3, 16.4, 16.5, 16.6, 16.7, 17.1, 17.2, 17.3, 17.4, 17.5_

- [ ] 19. Performance pass and release
  - Objective: measured frame rates, budgets with margin, and a submission-ready repository.
  - Guidance: measure each stop for 10 s with `?debug=fps` on a mid-range laptop and a mid-range phone (if no phone is available, use Chrome DevTools with 4Ã— CPU throttling and mobile emulation, and say so); profile and fix hot spots (octaves, render scale, blur and filter costs, the Â§16 adaptive step); confirm `npm run size` margins. Finish the README: run, build, deploy, live URL, a per-stop performance table, credits and licenses from Â§20, and "How Kiro was used" (spec, steering, KiroCrew plan, Claude verification). Add a submission checklist to the README: read the current official hackathon rules and Costume Contest requirements and update the checklist from them; public repository with `.kiro/` committed; MIT license; live URL; demo video and description if the rules ask for them.
  - Tests: `tests/e2e/perf.spec.ts` (atmosphere drawing buffer at most 0.6 Ã— viewport Ã— the DPR cap; live particles never exceed the cap during a full descent; the atmosphere stops drawing while the page is hidden); `npm run verify`.
  - Demo: the deployed GitHub Pages URL, with the fps overlay showing the targets on each stop.
  - Depends on: 18.
  - Owns: any path, including `README.md` and `tests/e2e/perf.spec.ts`.
  - Budget: 120m.
  - _Requirements: 18.1, 18.2, 18.3, 18.4, 18.5, 18.6, 18.7, 19.6_
