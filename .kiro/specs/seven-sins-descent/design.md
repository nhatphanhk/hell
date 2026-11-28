# Design Document

## 1. Overview

Inferno UI is one static page. The visitor scrolls from a title screen (the
Gate) through 7 pinned, full-screen layers. Behind the HTML, one WebGL canvas
paints smoke, heat and frost that blend from layer to layer; a 2D canvas adds
particles; a fixed HUD reads depth, temperature and the active sin. Every
layer's data lives in one typed config, and every layer's signature interaction
lives in its own folder, which the app discovers at build time.

Priorities, in order, from the brief: visual craft and atmosphere, custom
micro-interactions, typography, seamless transitions. Backend: none.

Scope decisions (owner, `brief.md` §2): continuous scroll with pinned stages and
no snapping; one-week solo budget, so one shared shader with per-layer
parameters, crossfades rather than bespoke transitions, simple particles, and a
short polish phase.

Experience walkthrough:

1. **Gate.** Smoke, rising embers, a flickering title, the epigraph from
   Inferno III, and "Begin Descent". The HUD reads Surface, 0 m, 18 °C.
2. **Scroll or jump down.** Each layer's stage pins for 150% of the viewport
   height. Its header, showcase and hint reveal on entry, hold during the
   middle, and dissolve on exit. The atmosphere, palette and HUD readings blend
   toward the next layer as the visitor travels.
3. **Seven showcases.** Pride's Mirror, Greed's magnet, Lust's aura and glass,
   Envy's watchers, Gluttony's devouring tiles, Wrath's strikes and fractures,
   Sloth's frozen spring and the Rest / Ascend controls.
4. **Exit.** "Ascend Back to Surface" climbs back to the Gate over 5 s while the
   HUD counts down, and the Gate shows the last line of the Inferno.

## 2. Stack decision

### 2.1 Options compared

Sizes are approximate gzip sizes of the libraries alone; the size check in CI
(§16) measures the real bundle.

| Option | Visual ceiling | JS size | One-week risk | Run and deploy | Verdict |
|---|---|---|---|---|---|
| **A. Vite + strict TypeScript, no UI framework; GSAP (ScrollTrigger, SplitText) + Lenis; one OGL full-screen shader; 2D canvas particles; Web Audio** | High: shader atmosphere plus DOM typography | ~60 KB | Low–medium | `npm ci && npm run dev`; static `dist/` | **Chosen** |
| B. Astro + the same libraries | Same as A | A + ~5 KB runtime | Medium | Static output | Islands add nothing to a one-page, all-interactive app |
| C. Svelte 5 + the same libraries | Same as A | A + ~10 KB | Medium | Static adapter | Reactivity helps little; most state is per-frame animation, not UI state |
| D. React + React Three Fiber + drei | Highest for real 3D scenes | 200 KB+ | High | Static build | Overkill for a full-screen 2D shader; slower to tune scroll pinning |
| E. Three.js (vanilla) | High | 150 KB+ | Medium | Static | Too heavy for one full-screen triangle |
| F. DOM/CSS + GSAP only | Medium: gradients, filters | ~45 KB | Lowest | Static | Cannot do convincing smoke, heat haze or frost |
| G. Canvas 2D only | Low for atmosphere, high for particles | ~0 KB | Low | Static | Full-screen noise at 60 fps is too slow on the CPU; loses DOM text and accessibility |

### 2.2 Chosen stack

Versions were read from the npm registry on 2026-11-27 and 2026-11-28. Task 1
installs exactly these (`--save-exact`); later tasks add no dependency without
the lead's approval. Node: 22.13 or a later 22.x, 24.x or 26.x release,
because ESLint 10 needs ^22.13 and Vitest 5 supports only the 22, 24 and 26
lines. CI uses Node 24.

| Package | Version | License | Role |
|---|---|---|---|
| `vite` | 8.4.0 | MIT | Dev server and static build |
| `typescript` | 6.0.3 | Apache-2.0 | Strict typing. npm's `latest` is 7.0.2, but `typescript-eslint` 8.74 supports only TypeScript below 6.1, so stay on 6.0; Task 1 takes the newest 6.0 patch (`npm view "typescript@<6.1" version`) |
| `gsap` | 3.15.1 | GSAP Standard "no charge" license | Tweens, `ScrollTrigger` pinning and scrub, `SplitText`, ticker |
| `lenis` | 1.3.28 | MIT | Smooth wheel scrolling on top of native scroll |
| `ogl` | 1.0.11 | Unlicense | Minimal WebGL wrapper for the atmosphere shader |
| `@fontsource-variable/cinzel` | 5.3.0 | OFL-1.1 | Display serif (inscriptional capitals) |
| `@fontsource-variable/cormorant-garamond` | 5.3.0 | OFL-1.1 | Body and lyrical display serif |
| `@fontsource-variable/jetbrains-mono` | 5.3.0 | OFL-1.1 | HUD numerals |
| `vitest` | 5.1.2 | MIT | Unit tests |
| `happy-dom` | 21.0.4 | MIT | DOM for the few unit tests that need one |
| `@playwright/test` | 1.65.1 | Apache-2.0 | End-to-end tests and screenshot capture |
| `@axe-core/playwright` | 4.14.1 | MPL-2.0 | Accessibility scans |
| `eslint` | 10.16.0 | MIT | Lint |
| `typescript-eslint` | 8.74.0 | MIT | TypeScript rules for ESLint |

### 2.3 Trade-offs

- **No component framework.** Eight sections built once from config do not need
  a virtual DOM. We give up components and reactivity and write small DOM
  builder functions plus explicit events. In return there is no framework
  runtime, no hydration, and nothing between GSAP and the elements it animates.
- **One shared shader.** A single fragment shader with per-layer uniforms
  (smoke, heat, frost, grain, vignette, pointer glow) gives every layer its own
  air at the cost of one program to tune. We give up bespoke 3D scenes per
  layer, which the one-week budget could not afford anyway.
- **OGL instead of Three.js.** We only draw one full-screen triangle. OGL's core
  is about 8 KB and its API is close to raw WebGL, so shader bugs stay visible.
- **GSAP.** ScrollTrigger pinning with scrubbed, reversible timelines is the
  core of the choreography, and SplitText drives the type effects. GSAP is free
  for this use, but its license is not OSI open source; the README credits it.
- **Lenis.** It smooths wheel input while the page still scrolls natively, so
  `position: sticky`, anchors, the keyboard and assistive technology keep
  working. Lenis is not created in reduced motion.
- **Continuous scroll with pinning (owner's choice).** It keeps keyboard,
  screen-reader and trackpad behavior intact. A fast scroller can skip past an
  interaction; the HUD navigation and each layer's instruction line mitigate
  that.
- **Procedural audio only.** No files to license, load or budget; the cost is
  simpler timbres.
- **Static hosting.** GitHub Pages from CI; any static host works. The base
  path comes from `BASE_PATH`.

## 3. Architecture

### 3.1 Module map

```mermaid
flowchart TD
  CFG[config: STOPS + validate] --> RENDER[ui/render]
  CFG --> THEME[core/theme]
  CFG --> HUD[ui/hud]
  CFG --> ATM[gfx/atmosphere]
  CFG --> PART[gfx/particles]
  CFG --> AUD[audio/engine]
  MOT[core/motion: data-motion] --> SCROLL & ATM & PART & REG & THEME & HUD
  TICK[core/ticker: gsap.ticker] --> SCROLL[core/scroll: Lenis + ScrollTrigger]
  TICK --> HUD & ATM & PART & REG
  ACT[core/active-stop] --> THEME & HUD & PART & AUD & REG & SCROLL
  PTR[core/pointer] --> ATM & REG
  REG[layers/registry] -->|LayerContext| MODS[layers/pride … layers/sloth]
  MODS -->|cue| BUS[audio/bus] --> AUD
  SHELL[ui/layer-shell] --> SCROLL
  GATE[ui/gate] --> SCROLL
```

### 3.2 Startup (`src/main.ts`, wiring only)

1. Import styles and fonts.
2. `validateStops(STOPS)`; on failure throw `ConfigError` (criterion 4.3).
3. `flags = parseFlags(location.search)` (§7.8).
4. `motion = createMotion()` sets `<html data-motion>`.
5. `render(STOPS)` builds the Gate, the 7 sections and the footer inside
   `main`. `hud.ts` builds the skip link and the HUD; `atmosphere.ts` and
   `particles.ts` create their own canvases.
6. `theme`, `ticker`, `pointer`, `atmosphere`, `particles`, `scroll`
   (Lenis, pins and shells), `activeStop`, `hud`, `gate`, `registry`, then the
   audio bus (and, from Task 16, the engine).
7. Apply the initial hash (criterion 3.4).
8. `motion.onChange` rebuilds: `scroll.rebuild()`, `registry.remountAll()`,
   `atmosphere.setMotion()`, `particles.setMotion()`, `theme.setMotion()`.

### 3.3 Frame loop

One loop, the GSAP ticker (criterion 18.2). `dt` is in seconds, clamped to
0.1 s, and multiplied by the global time scale (Sloth's Rest sets 0.25).

```mermaid
sequenceDiagram
  participant T as gsap.ticker
  participant L as Lenis
  participant D as depth + hud
  participant A as atmosphere
  participant P as particles
  participant R as registry
  T->>L: lenis.raf(time × 1000) (full motion only)
  L-->>T: scroll event → ScrollTrigger.update
  T->>D: target = interpolate(scrollY); ease toward it; write text if changed
  T->>A: blend = blendAt(scrollY); set uniforms; draw (skipped when static or hidden)
  T->>P: step and draw particles
  T->>R: update(dt) for active stop and its neighbors
```

### 3.4 Active-stop change

`core/active-stop` observes each section with an `IntersectionObserver`
(`rootMargin: "-50% 0px -50% 0px"`), so the active stop is the section crossing
the viewport's vertical center. Pin spacing lives inside each section, so the
observer stays correct while stages are pinned. On change it emits
`{ from, to }`, and in this order:

1. `theme.apply(to)` (1.2 s color transition).
2. `hud.setActive(to)` (name, `aria-current`, debounced announcement, hash).
3. `scroll.setSmoothing(to.scroll.lerp)`.
4. `particles.setKind(to.particles)`.
5. `registry.setActive(to.id)` (`leave` the old, `enter` the new).
6. `audio.setStop(to)` (2 s crossfade when sound is on).

## 4. Source layout

```
.github/workflows/ci.yml        verify on PRs and main; deploy job on main
.kiro/specs/seven-sins-descent/ this spec
.kiro/steering/                 agent context (product, tech, structure, crew-worker)
docs/verification/              Claude's reports (not shipped)
public/favicon.svg
scripts/size.mjs                budget check CLI over dist/
scripts/size-budget.mjs         pure budget evaluation
scripts/size-budget.test.ts
src/main.ts                     startup wiring only
src/config/   schema.ts surface.ts layers.ts validate.ts validate.test.ts
src/core/     color.ts math.ts rng.ts theme.ts motion.ts active-stop.ts ticker.ts
              scroll.ts pointer.ts depth.ts debug.ts (+ *.test.ts for pure modules)
src/gfx/      atmosphere.ts atmosphere.vert.glsl atmosphere.frag.glsl
              atmosphere.math.ts particles.ts particles.math.ts (+ tests)
src/ui/       render.ts layer-shell.ts choreography.math.ts gate.ts hud.ts (+ tests)
src/layers/   types.ts registry.ts registry.test.ts fallback.ts fallback.css
src/layers/<id>/  index.ts <id>.css <id>.math.ts <id>.math.test.ts <id>.e2e.ts
src/audio/    bus.ts engine.ts engine.test.ts voices.ts
src/styles/   fonts.css tokens.css base.css typography.css layers.css hud.css
              gate.css atmosphere.css
tests/e2e/    *.spec.ts helpers.ts
tests/capture/capture.spec.ts   screenshot capture (separate Playwright config)
index.html package.json package-lock.json tsconfig.json vite.config.ts
playwright.config.ts playwright.capture.config.ts eslint.config.js
README.md LICENSE CLAUDE.md
```

`<id>` is one of `pride`, `greed`, `lust`, `envy`, `gluttony`, `wrath`, `sloth`.

## 5. Config and data model

### 5.1 Types (`src/config/schema.ts`)

```ts
export type LayerId = 'pride' | 'greed' | 'lust' | 'envy' | 'gluttony' | 'wrath' | 'sloth';
export type StopId = 'surface' | LayerId;
export type Hex = `#${string}`;                      // #rrggbb

export interface Palette {
  bg: Hex; bgDeep: Hex; surface: Hex;                 // page, deep shadow, cards/panels
  ink: Hex; inkMuted: Hex;                            // text
  accent: Hex;                                        // focus rings, text highlights, UI edges
  accentAlt: Hex;                                     // decoration only: glows, gradients, particles; never text or UI boundaries
}
export interface TypeVoice {
  display: 'cinzel' | 'cormorant';
  displayWeight: number;                              // Cinzel 400–900, Cormorant 300–700
  displayTracking: string;                            // CSS letter-spacing, e.g. '0.18em'
  displayCase: 'uppercase' | 'none' | 'lowercase';
  displayItalic: boolean;
  bodyWeight: number;                                 // Cormorant 300–700
  bodyItalic: boolean;
}
export interface AtmosphereParams {                   // all 0–1 except speed (0–2)
  smoke: number; heat: number; frost: number; grain: number;
  vignette: number; speed: number; pointerGlow: number;
}
export type ParticleKind = 'ember' | 'dust' | 'mote' | 'spore' | 'ash' | 'snow';
export interface ParticleParams {
  kind: ParticleKind;
  density: number;                                    // 0–1, fraction of the device cap
  speed: number;                                      // px per second
  size: [min: number, max: number];                   // px
  colors: Hex[];
  direction: 'up' | 'down' | 'drift';
}
export interface DroneParams {
  root: number; detune: number;                       // Hz, cents
  noise: number; cutoff: number; lfo: number;         // 0–1, Hz, Hz
}
export interface Epigraph { text: string; source: string }   // source like 'Inferno V.31–32'
export interface StopCopy {
  kicker: string; title: string; epigraph: Epigraph; body: string; instruction: string;
  showcase: Record<string, string>;                   // every visible string a showcase uses (§9)
}
export interface StopConfig {
  id: StopId; order: number;                          // 0 for surface, 1–7 for layers
  name: string; latin: string;
  depth: number; temperature: number;                 // meters, °C
  palette: Palette; voice: TypeVoice;
  atmosphere: AtmosphereParams; particles: ParticleParams; drone: DroneParams;
  hud: { damping: number };                           // seconds
  scroll: { lerp: number };                           // Lenis lerp
  copy: StopCopy;
}
```

`src/config/surface.ts` exports the Gate entry; `src/config/layers.ts` exports
the 7 layer entries and `STOPS: readonly StopConfig[]` (Gate first, then the
layers in order). Nothing else in the app defines stop data (criterion 4.2).

### 5.2 Values

| id | order | name / latin | depth | temp | HUD damping | lerp |
|---|---|---|---|---|---|---|
| surface | 0 | Surface / Superficies | 0 m | 18 °C | 0.15 s | 0.1 |
| pride | 1 | Pride / Superbia | 666 m | 111 °C | 0.15 s | 0.1 |
| greed | 2 | Greed / Avaritia | 1,332 m | 222 °C | 0.15 s | 0.1 |
| lust | 3 | Lust / Luxuria | 1,998 m | 333 °C | 0.15 s | 0.1 |
| envy | 4 | Envy / Invidia | 2,664 m | 444 °C | 0.15 s | 0.1 |
| gluttony | 5 | Gluttony / Gula | 3,330 m | 555 °C | 0.15 s | 0.1 |
| wrath | 6 | Wrath / Ira | 3,996 m | 616 °C | 0.15 s | 0.1 |
| sloth | 7 | Sloth / Acedia | 4,662 m | 666 °C | 1.2 s | 0.05 |

Depth steps by 666 m. Temperature rises every layer and ends at 666 °C; Wrath's
616 nods to the variant number of the beast. Sloth stays visually frozen at the
hottest reading (owner assumption in `brief.md`).

Palettes (contrast checked with the WCAG formula on 2026-11-27: `ink` and
`inkMuted` are at least 6.3:1 on both `bg` and `surface`; `accent` is at least
4.8:1 on both). `accentAlt` is not contrast-checked (Lust's and Gluttony's are
below 3:1 on `surface`), so it is used only for decoration:

| id | bg | bgDeep | surface | ink | inkMuted | accent | accentAlt |
|---|---|---|---|---|---|---|---|
| surface | #0b0a0a | #050404 | #1a1716 | #efe6dc | #a39890 | #e25822 | #ffcf7a |
| pride | #07070a | #020203 | #14131a | #f3ead3 | #a89f8a | #d4af37 | #f7e7a1 |
| greed | #03140f | #010a07 | #0a2a1f | #eef6e8 | #9fb8a8 | #ffb627 | #2fbf71 |
| lust | #14030a | #0a0105 | #2a0715 | #fbe9ee | #d4a5b4 | #f7a8c4 | #c0143c |
| envy | #0b1114 | #05090b | #16222a | #e6f2ec | #93aaa2 | #3ee08f | #00a86b |
| gluttony | #140904 | #0a0402 | #2b140a | #fbeadb | #c9a688 | #ff9f1c | #a8431c |
| wrath | #0d0b0b | #050404 | #1f1a19 | #f5e6e1 | #b39a93 | #ff4d1f | #ffb38a |
| sloth | #070a1a | #03040c | #121735 | #dfe3ef | #9aa1b5 | #8fa8ff | #6d7385 |

Typography voices (`display`, weight, tracking, case, italic / body weight, italic):

| id | Display | Body |
|---|---|---|
| surface | Cinzel 700, 0.18em, uppercase | Cormorant 400, italic |
| pride | Cinzel 800, 0.24em, uppercase | Cormorant 500 |
| greed | Cinzel 600, 0.08em, uppercase | Cormorant 500 |
| lust | Cormorant 300, -0.01em, none, italic | Cormorant 400, italic |
| envy | Cinzel 500, 0.32em, uppercase | Cormorant 400 |
| gluttony | Cormorant 700, -0.02em, none | Cormorant 600 |
| wrath | Cinzel 900, 0.04em, uppercase | Cormorant 600 |
| sloth | Cormorant 300, 0.4em, lowercase | Cormorant 300, italic |

Atmosphere (`smoke, heat, frost, grain, vignette, speed, pointerGlow`):

| id | Values |
|---|---|
| surface | 0.8, 0.2, 0, 0.35, 0.7, 0.6, 0.2 |
| pride | 0.4, 0.1, 0, 0.25, 0.85, 0.4, 0.6 |
| greed | 0.5, 0.2, 0, 0.3, 0.75, 0.6, 0.4 |
| lust | 0.7, 0.15, 0, 0.2, 0.7, 0.5, 0.5 |
| envy | 0.6, 0.05, 0, 0.35, 0.8, 0.45, 0.3 |
| gluttony | 0.85, 0.35, 0, 0.4, 0.75, 0.7, 0.2 |
| wrath | 0.6, 1.0, 0, 0.45, 0.65, 1.2, 0.3 |
| sloth | 0.3, 0, 1.0, 0.3, 0.9, 0.15, 0.1 |

Particles (`kind, density, speed px/s, size px, colors, direction`):

| id | Values |
|---|---|
| surface | ember, 0.6, 40, [1, 3], [#ff8a3d, #ffcf7a], up |
| pride | dust, 0.35, 12, [1, 2], [#d4af37, #f7e7a1], drift |
| greed | dust, 0.5, 20, [1, 3], [#ffb627, #2fbf71], drift |
| lust | mote, 0.4, 15, [2, 4], [#f7a8c4, #c0143c], drift |
| envy | spore, 0.4, 10, [1, 3], [#3ee08f, #00a86b], drift |
| gluttony | ash, 0.7, 25, [1, 4], [#ff9f1c, #a8431c], down |
| wrath | ember, 1.0, 90, [1, 3], [#ff4d1f, #ffb38a], up |
| sloth | snow, 0.5, 8, [1, 3], [#dfe3ef, #8fa8ff], down |

Drones (`root Hz, detune cents, noise, cutoff Hz, lfo Hz`):

| id | Values |
|---|---|
| surface | 55, 7, 0.25, 600, 0.05 |
| pride | 65.41, 5, 0.1, 900, 0.07 |
| greed | 73.42, 9, 0.15, 1100, 0.11 |
| lust | 61.74, 12, 0.1, 800, 0.09 |
| envy | 58.27, 15, 0.2, 700, 0.13 |
| gluttony | 49, 6, 0.35, 500, 0.06 |
| wrath | 41.2, 20, 0.5, 1400, 0.3 |
| sloth | 36.71, 3, 0.15, 300, 0.02 |

Copy, epigraphs and showcase strings are in §9.

### 5.3 Validation (`src/config/validate.ts`)

`validateStops(stops)` returns the stops or throws `ConfigError` with the
message `stop "<id>": <field path> <problem>`, for example
`stop "lust": palette.inkMuted contrast 3.9 is below 4.5 on bg`. Rules
(criterion 4.3):

1. Exactly 8 entries; ids unique and from `StopId`; `order` values are exactly
   0–7 and match array position; `surface` has order 0.
2. `depth` and `temperature` strictly increase with `order`.
3. Every string field is non-empty, including every `copy.showcase` value and
   `copy.epigraph.source`.
4. Every `Hex` matches `/^#[0-9a-f]{6}$/i`.
5. Contrast (`core/color.ts`, WCAG 2.x relative luminance): `ink` and
   `inkMuted` ≥ 4.5 on `bg` and on `surface`; `accent` ≥ 3 on `bg`.
6. Numeric ranges: atmosphere values 0–1 (speed 0–2), particle `density` 0–1,
   `size[0] <= size[1]`, `hud.damping` 0–2 s, `scroll.lerp` 0.01–1.
7. Each layer's `copy.showcase` has the keys listed for it in §9.

`validate.test.ts` runs the real `STOPS` (must pass) and one mutated copy per
rule (must throw with the right id and field).

## 6. Layer contract and registry

### 6.1 Contract (`src/layers/types.ts`)

```ts
export type CueName = 'descend' | 'chime' | 'coin' | 'collapse' | 'glass' | 'blink'
  | 'gulp' | 'strike' | 'rest' | 'wake' | 'ascend';

export interface PointerState {
  readonly x: number; readonly y: number;             // viewport px, last known
  readonly type: 'mouse' | 'pen' | 'touch';
  readonly lastTap: { x: number; y: number; t: number } | null;
  local(el: Element): { x: number; y: number; nx: number; ny: number }; // nx, ny in -1..1 from el center
  inside(el: Element): boolean;
  idleMs(): number;                                   // ms since the last input of any kind
}
export interface BurstOptions {
  x: number; y: number; count: number;                // count is clamped to the free pool
  colors?: string[]; speed?: number; spread?: number; // px/s, radians
}
export interface LayerContext {
  config: StopConfig;                                 // this layer's entry
  section: HTMLElement;                               // <section data-stop=id>
  frame: HTMLElement;                                 // .layer__frame; the only element a module may shake
  slot: HTMLElement;                                  // showcase slot; the module renders here
  hintId: string;                                     // id of the instruction line
  pointer: PointerState;
  motion: { readonly reduced: boolean };              // fixed for the life of this instance
  device: { readonly coarse: boolean; readonly narrow: boolean; readonly lowPower: boolean }; // live
  atmosphere: { pulse(strength: number, at?: { x: number; y: number }): void }; // strength ≤ 0.15
  particles: { burst(o: BurstOptions): void };
  audio: { cue(name: CueName, o?: { pitch?: number; gain?: number }): void };  // pitch in semitones
  time: { setScale(scale: number): void; readonly scale: number };
  navigation: {
    scrollToStop(id: StopId, o?: { duration?: number }): Promise<void>;       // focuses the heading
    ascend(): Promise<void>;                          // 5 s climb to the Gate (§10.1)
  };
  announce(message: string): void;                    // polite live region
  rng: () => number;                                  // seeded per layer, 0–1
  gsap: gsap.Context;                                 // tweens made inside are reverted on destroy
}
export interface LayerInstance {
  enter(): void;                                      // this layer became the active stop
  leave(): void;                                      // it stopped being the active stop
  update(dt: number, time: number): void;             // per frame while active or a neighbor
  destroy(): void;                                    // remove listeners and DOM; ctx.gsap is reverted for you
}
export interface LayerModule { id: LayerId; mount(ctx: LayerContext): LayerInstance }
export const defineLayer = (m: LayerModule): LayerModule => m;
```

Rules for every module:

- Render only inside `ctx.slot`; transform only `ctx.frame` and your own
  elements; style only under `[data-stop="<id>"]` in `<id>.css`. One
  exception: a module may decorate its own section's header through
  `ctx.section` (add classes, or split text with a `SplitText` created inside
  `ctx.gsap`), and must undo it on `destroy` (Wrath's heat haze, Sloth's word
  fade).
- Read every visible string from `ctx.config.copy.showcase` (§9) and every
  color from the section's `--s-*` tokens (§7.6).
- Give the module root `data-layer-module="<id>"`; give elements that tests
  read a `data-test` attribute; expose state as `data-*` attributes.
- Put pure math in `<id>.math.ts` and unit-test it there.
- Respect `ctx.motion.reduced` at mount; the registry remounts every module
  when the motion mode changes.
- Add every focusable showcase element's `aria-describedby="<ctx.hintId>"`.
- Use `click` and `pointermove` (passive), never `preventDefault` on touch
  moves, and `touch-action: pan-y` on interactive surfaces, so vertical scroll
  always works.

### 6.2 Lifecycle

```mermaid
stateDiagram-v2
  [*] --> Mounted: mount(ctx)
  Mounted --> Active: enter()
  Active --> Mounted: leave()
  Mounted --> [*]: destroy() (motion change or teardown)
  Active --> [*]: destroy()
  Mounted --> Fallback: throws
  Active --> Fallback: throws
```

`update` runs every frame while the layer is the active stop or adjacent to it
(criterion 18.2).

### 6.3 Registry (`src/layers/registry.ts`)

- Discovery: `import.meta.glob<{ default: LayerModule }>('./*/index.ts', { eager: true })`.
  The folder name must equal `default.id` and a configured layer id; otherwise
  the module counts as missing and the registry logs one console error.
- At startup it mounts every found module into its slot and sets
  `data-module-state="mounted"`; a layer with no module gets the sigil fallback
  and `data-module-state="fallback"`, with no console output (criterion 4.5).
- Every lifecycle call is wrapped in `try/catch`. On a throw: log one
  `console.error`, try `destroy()`, revert its `gsap` context, mount the sigil
  fallback, and never call that module again until the next remount.
- `?break=<id>` makes that module's `mount` throw, so tests can exercise the
  fallback path.
- `remountAll()` destroys and remounts every instance (motion-mode change).

### 6.4 Sigil fallback (`src/layers/fallback.ts`)

A decorative SVG sigil (a ring and a seven-point star in `--s-accent`,
`aria-hidden="true"`) and the visible text "This layer is still sealed." It has
no interaction and no animation in reduced motion; in full motion it slowly
rotates.

## 7. Core runtime

### 7.1 Motion (`core/motion.ts`)

`resolveMotion(osReduced: boolean, override: 'full' | 'reduced' | null)`
returns `override ?? (osReduced ? 'reduced' : 'full')`. `createMotion()` reads
`matchMedia('(prefers-reduced-motion: reduce)')`, listens for changes, holds the
HUD toggle's override for the visit (never stored), writes
`<html data-motion="full|reduced">`, and notifies subscribers (criteria 15.1,
15.2, 15.4).

### 7.2 Ticker (`core/ticker.ts`)

Wraps `gsap.ticker` with `gsap.ticker.lagSmoothing(0)`. `add(fn(dt, time))`
passes `dt` in seconds, clamped to 0.1 and multiplied by the time scale.
`setScale(s)` also sets `gsap.globalTimeline.timeScale(s)`, so Rest slows
tweens, particles, the atmosphere and module updates together.

### 7.3 Scroll (`core/scroll.ts`)

- Full motion: `new Lenis({ lerp, smoothWheel: true, syncTouch: false,
  autoRaf: false })`, `lenis.on('scroll', ScrollTrigger.update)`, and
  `gsap.ticker.add(t => lenis.raf(t * 1000))`, per the Lenis GSAP recipe.
  Import `lenis/dist/lenis.css`. `ScrollTrigger.config({ ignoreMobileResize: true })`.
- Reduced motion: no Lenis, no ScrollTriggers; native scroll.
- `setSmoothing(lerp)` sets `lenis.options.lerp` (criteria 6.4, 13.5).
- `scrollToStop(id, { duration?, instant? })`: full motion uses
  `lenis.scrollTo(y, { duration, easing: easeInOutCubic, lock: true })`;
  reduced motion or `instant` uses `window.scrollTo({ top: y, behavior: 'instant' })`.
  Default duration is `jumpDuration(stops travelled)` (§8.3). After arrival it
  focuses `#<id>-title` with `preventScroll: true`.
- `rebuild()` kills every ScrollTrigger and the Lenis instance and creates them
  again for the current motion mode, then restores the active stop and its
  layer progress. Resize and orientation changes call `ScrollTrigger.refresh()`
  and restore the same way (criterion 17.5).

### 7.4 Active stop (`core/active-stop.ts`)

As in §3.4. Emits only when the id changes.

### 7.5 Depth math (`core/depth.ts`)

- `readingPoints(layout)`: the Gate is 0; a layer is
  `pinStart + 0.2 × (pinEnd − pinStart)` in full motion and the section top in
  reduced motion.
- `interpolate(y, points, stops)`: piecewise linear between consecutive points,
  clamped at both ends; returns `{ depth, temperature, from, to, t }`.
- `formatDepth(4662)` → `"4,662 m"` (`Intl.NumberFormat('en-US')`, rounded);
  `formatTemp(666)` → `"666 °C"`.
- `damp(current, target, tau, dt)` = `target + (current − target) × e^(−dt / tau)`;
  `tau = 0` returns `target`. The HUD uses the active stop's `hud.damping` as
  `tau`, and 0 in reduced motion (criterion 2.6).

### 7.6 Theme (`core/theme.ts`)

- `tokensFor(stop)` maps the palette and voice to custom properties:
  `--c-bg --c-bg-deep --c-surface --c-ink --c-ink-muted --c-accent --c-accent-alt`
  and `--v-display-family --v-display-weight --v-display-tracking
  --v-display-case --v-display-style --v-body-weight --v-body-style`.
- Root tokens (`--c-*`) follow the active stop and drive the page background,
  HUD and fallback atmosphere. The color tokens are registered with
  `CSS.registerProperty({ syntax: '<color>', inherits: true })` so they
  transition over 1.2 s; reduced motion sets `transition: none` (criterion 5.2).
- Each section also carries its own tokens inline: colors as `--s-bg …
  --s-accent-alt` and voice values as `--s-v-display-family … --s-v-body-style`,
  so a section shows its own palette and voice while it scrolls into view,
  before it becomes active.
- Focus ring: `outline: 2px solid var(--s-accent, var(--c-accent));
  outline-offset: 3px` on `:focus-visible` (criterion 5.5).

### 7.7 Pointer (`core/pointer.ts`)

One passive listener each for `pointermove`, `pointerdown`, `keydown`, `wheel`
and `scroll` on `window` feeds the shared `PointerState`. `local(el)` caches
the element's rect once per frame. Low-power detection:
`navigator.hardwareConcurrency <= 4 || navigator.deviceMemory <= 4`.

### 7.8 Debug flags (`core/debug.ts`)

`parseFlags('?debug=fps,test&nogl&break=pride')` →
`{ fps: true, test: true, nogl: true, breakId: 'pride' }`.

- `fps`: a fixed overlay (`aria-hidden="true"`) showing the current frame rate
  and the 10 s average, updated 4 times per second (criterion 18.7).
- `test`: exposes `window.__inferno` for Playwright. It changes no behavior.
  `debug.ts` declares the whole interface in Task 4; members added by later
  tasks are optional until their task lands:

```ts
export interface InfernoTestApi {
  ready: Promise<void>;                               // T4: fonts, layout and initial hash applied
  scrollToStop(id: StopId, o?: { instant?: boolean; duration?: number }): Promise<void>; // T4
  activeStop(): StopId;                               // T4
  readingPoint(id: StopId): number;                   // T4
  motion(): 'full' | 'reduced';                       // T4
  hud?(): { name: string; latin: string; depth: number; temperature: number }; // T5, displayed values
  atmosphere?(): { mode: 'webgl' | 'fallback'; bufferWidth: number; bufferHeight: number;
                   drawing: boolean; frames: number }; // T6
  particles?(): { live: number; cap: number };        // T7
  ascend?(): Promise<void>;                           // T7
  measureAudioPeak?(seconds?: number): Promise<number>; // T16: worst-case offline render, linear peak
}
```
- `nogl`: forces the CSS atmosphere (criterion 18.4).
- `break=<id>`: forces that layer module to throw on mount (§6.3).

## 8. Shared choreography

### 8.1 Section DOM (built by `ui/render.ts`)

```html
<section id="pride" class="layer" data-stop="pride" aria-labelledby="pride-title" style="--s-bg:#07070a; …">
  <div class="layer__stage">                         <!-- pinned; height 100svh -->
    <div class="layer__frame">                       <!-- shake target -->
      <header class="layer__header">
        <p class="layer__kicker">Layer I · Superbia</p>
        <h2 id="pride-title" class="layer__title" tabindex="-1">Pride</h2>
        <p class="layer__reading">666 m below the surface · 111 °C</p>
        <blockquote class="layer__epigraph"><p>…</p><footer><cite>Inferno XXXIV.34–35</cite></footer></blockquote>
        <p class="layer__body">…</p>
      </header>
      <div class="layer__showcase" data-slot="showcase"></div>
      <p class="layer__hint" id="pride-hint">…instruction…</p>
    </div>
  </div>
</section>
```

### 8.2 Pinned timeline (`ui/layer-shell.ts`)

Full motion only. One ScrollTrigger per layer: `trigger: section`,
`pin: .layer__stage`, `start: 'top top'`, `end: '+=150%'`, `scrub: true`,
`pinSpacing: true`. The scrubbed timeline has three stages
(`choreography.math.ts` `stageOf(progress)`):

| Stage | Progress | Animation |
|---|---|---|
| Entry | 0–0.2 | Header from `y: 6svh, opacity: 0, blur(8px)` to rest; showcase from `scale: 0.94, opacity: 0`; hint fades in at 0.12–0.2 |
| Middle | 0.2–0.8 | Gentle parallax: header drifts to `y: −2svh`, showcase to `y: 1svh` |
| Exit | 0.8–1.0 | Header and hint to `opacity: 0, y: −6svh, blur(6px)`; showcase to `opacity: 0, scale: 1.03` |

Scrubbing makes every stage reverse when the visitor scrolls up (criterion
6.2). The Gate is not pinned: its own ScrollTrigger (`start: 'top top'`,
`end: 'bottom top'`, scrub) scales the title from 1 to 1.12 and fades it out as
Pride rises over it.

### 8.3 Crossfades and jumps

- Atmosphere blend: between consecutive reading points,
  `t = smoothstep(0.3, 0.7, linear progress)` mixes every color and parameter of
  the two stops (`atmosphere.math.ts` `blendStops(a, b, t)`), so the air changes
  most while a section boundary crosses the screen (criterion 6.3). Task 17
  tunes the curve.
- Theme: switches on active-stop change with the 1.2 s token transition.
- Jumps: `jumpDuration(n) = n === 0 ? 0 : Math.min(3, 0.9 + 0.3 × (n − 1))`
  seconds for `n` stops travelled (criterion 3.2), eased in-out cubic, with
  scrolling locked until arrival. Sloth's Ascend overrides it with 5 s. The
  3.0 s cap only matters if stops are added: with 8 stops the longest jump is
  7 stops, 2.7 s.

## 9. Copy, epigraphs and showcase strings

Epigraphs come from Henry Wadsworth Longfellow's translation of the *Inferno*
(1867, public domain). The wording below was written from memory because
Project Gutenberg was unreachable when this spec was written. **Task 2 checks
each line** against the Project Gutenberg text, or Wikisource's transcription
of the 1867 translation if Gutenberg is down, and corrects the wording if it
differs, keeping the canto and line references. If neither source is
reachable, Task 2 keeps the wording, lists every unchecked line in its PR, and
continues. Task 2 checks Pride's inscription against a Vulgate text of
Ecclesiasticus 10:15 the same way. The layer order is the brief's, not
Dante's circle order, so the copy never claims a circle number.

| id | kicker | title | epigraph | source |
|---|---|---|---|---|
| surface | The Seven Sins Descent | Inferno UI | All hope abandon, ye who enter in! | Inferno III.9 |
| pride | Layer I · Superbia | Pride | Were he as fair once, as he now is foul, / And lifted up his brow against his Maker, | Inferno XXXIV.34–35 |
| greed | Layer II · Avaritia | Greed | For all the gold that is beneath the moon, / Or ever has been, of these weary souls / Could never make a single one repose. | Inferno VII.64–66 |
| lust | Layer III · Luxuria | Lust | The infernal hurricane that never rests / Hurtles the spirits onward in its rapine; | Inferno V.31–32 |
| envy | Layer IV · Invidia | Envy | Envy and Arrogance and Avarice / Are the three sparks that have all hearts enkindled. | Inferno VI.74–75 |
| gluttony | Layer V · Gula | Gluttony | Cerberus, monster cruel and uncouth, / With his three gullets like a dog is barking | Inferno VI.13–14 |
| wrath | Layer VI · Ira | Wrath | They smote each other not alone with hands, / But with the head and with the breast and feet, | Inferno VII.112–113 |
| sloth | Layer VII · Acedia | Sloth | We sullen were / In the sweet air, which by the sun is gladdened, / Bearing within ourselves the sluggish reek; | Inferno VII.121–123 |

`/` marks a line break. On the Gate the kicker renders as the subtitle.

| id | body | instruction |
|---|---|---|
| surface | Seven layers lie beneath you, each hotter than the last. | Scroll to descend, or press Begin Descent. Use the Layers navigation to jump anywhere. |
| pride | The first to fall was the most beautiful. Here the mirror loves you back, as long as you keep looking. | Move your cursor to tilt the mirror and aim the light. On touch, tap to place it. Focus the mirror to read it all. |
| greed | The vault is open and the gold leans toward your hand. Take it. Then take more. | Bring your cursor near the button and it comes to you. Click, tap, or press Enter to take the gold. |
| lust | A warm wind that never stops. Everything here bends toward you and nothing holds still. | Move your cursor and the aura follows. Tap or focus a pane to draw it there. |
| envy | They are watching what you choose, and they want it more than you do. | Move your cursor and the eyes follow. Hover, tap, or focus a card and its neighbors covet it. |
| gluttony | Linger and it grows. Linger longer and it eats whatever sits beside it. | Hover or focus a dish to let it feed. On touch, tap a dish to feed it and tap again to stop. |
| wrath | The air shimmers and the ground is already cracked. Add to it. | Click or tap anywhere on the stage to strike, or press the Strike button. |
| sloth | At the bottom nothing hurries, not even the light. Rest here, or climb back to the stars. | Move slowly and the ice follows, eventually. Press Rest to still the world, or Ascend to return to the surface. |

Showcase strings (`copy.showcase`; the validator requires exactly these keys):

| id | keys and values |
|---|---|
| surface | `cta`: Begin Descent · `scrollCue`: Scroll to descend · `returnLine`: Thence we came forth to rebehold the stars. · `returnSource`: Inferno XXXIV.139 |
| pride | `mirrorLabel`: The Mirror · `inscription`: INITIUM OMNIS PECCATI EST SUPERBIA · `inscriptionTranslation`: Pride is the beginning of all sin. (Ecclesiasticus 10:15) |
| greed | `button`: Take the Gold · `hoardUnit`: coins · `collapse`: The hoard collapses. Nothing is left. |
| lust | `pane1`: Desire · `pane2`: Devotion · `pane3`: Undertow |
| envy | `card1`: Their Crown · `card2`: Their Gold · `card3`: Their Lover · `card4`: Their Feast |
| gluttony | `dish1`: Bread · `dish2`: Wine · `dish3`: Honey · `dish4`: Marrow · `dish5`: Ash · `desc1`: Warm, and never enough. · `desc2`: Poured past the brim. · `desc3`: Sweet enough to drown in. · `desc4`: Cracked open for the last of it. · `desc5`: What is left when the feast is gone. |
| wrath | `strike`: Strike |
| sloth | `rest`: Rest · `wake`: Wake · `ascend`: Ascend Back to Surface · `lament`: Now we are sullen in this sable mire. |

Section reading text (criterion 2.4): the Gate shows "At the surface · 0 m ·
18 °C"; a layer shows "<depth> below the surface · <temperature>", for example
"666 m below the surface · 111 °C". The footer reads: "Built for the Kiro
Halloween Hackathon. Epigraphs from Dante's Inferno, translated by Henry
Wadsworth Longfellow (1867)."

## 10. Gate and HUD

### 10.1 Gate (`ui/gate.ts`)

- Layout: centered column on `--s-*` Gate tokens. Title in the Gate voice at
  `clamp(3rem, 10vw, 9rem)`; subtitle in Cormorant italic; epigraph with cite;
  body; the CTA `<a class="gate__cta" href="#pride">` styled as an ember-edged
  button (min 44 × 44 px); the scroll cue (`aria-hidden="true"`, a text label
  and a falling line) while the scroll position is under 10% of the viewport
  height (criterion 1.5); and a hidden return line `<p class="gate__return" hidden>`.
- On load (full motion): SplitText splits the title into characters that
  flicker in over 1.2 s, each character varying opacity between 0.6 and 1 at
  most 3 times per second. Smoke and embers come from the atmosphere and the
  particles (criterion 1.2).
- CTA: `click` (Enter on a link and Space via a `keydown` handler) calls
  `preventDefault()`, cues `descend`, and calls `scrollToStop('pride')`
  (criterion 1.3). Without JavaScript the link still jumps to `#pride`.
- `ascend()` (used by Sloth): `scrollToStop('surface', { duration: 5 })`, cue
  `ascend`, unhide the return line, then focus the Gate heading (criterion 13.7).
- Reduced motion: no flicker, static scroll cue, instant jumps (criterion 1.6).

### 10.2 HUD (`ui/hud.ts`, `styles/hud.css`)

```html
<a class="skip-link" href="#descent">Skip to the descent</a>
<header class="hud" data-test="hud">
  <div class="hud__readout">
    <p class="hud__name"><span data-test="hud-name">Surface</span> <span class="hud__latin" data-test="hud-latin">Superficies</span></p>
    <p class="hud__depth" data-test="hud-depth">0 m</p>
    <p class="hud__temp" data-test="hud-temp">18 °C</p>
    <div class="hud__thermo" aria-hidden="true"><span></span></div>
  </div>
  <nav class="hud__nav" aria-label="Layers">
    <button class="hud__menu" type="button" aria-expanded="false" aria-controls="hud-stops">Layers</button>
    <ol id="hud-stops"><li><a href="#surface" data-stop="surface">Surface <span>0 m</span></a></li> …</ol>
  </nav>
  <div class="hud__controls">
    <button class="hud__motion" type="button" aria-pressed="false" data-test="motion-toggle">Reduce motion</button>
    <!-- Task 16 adds the Sound toggle here -->
  </div>
  <p class="visually-hidden" aria-live="polite" data-test="announcer"></p>
</header>
<main id="descent" tabindex="-1">…sections…</main>
<footer class="site-footer">…</footer>
```

- Readout (top left): sin name in the active accent, Latin name in italics,
  depth and temperature in JetBrains Mono with `font-variant-numeric:
  tabular-nums`, and a thermometer bar filled to
  `(temperature − tMin) / (tMax − tMin)`, where `tMin` and `tMax` are the first
  and last stops' temperatures in `STOPS` (criterion 4.2). Text is written only when the rounded
  value changes. The readout is not a live region; announcements go through the
  announcer (criteria 2.1–2.3, 2.5).
- Navigation, 600 px and wider: a vertical depth rail on the right edge, one
  tick link per stop positioned by depth, labels visible on hover, focus and for
  the active stop, and a marker at `depth / dMax` (`dMax` = the last stop's
  depth in `STOPS`). Below 600 px: a compact top
  bar and the "Layers" menu button; the list opens as a panel, Escape closes it
  and returns focus to the button, and choosing a stop closes it and jumps
  (criteria 3.1–3.3).
- Links call `preventDefault()` and `scrollToStop(id)`; the active link gets
  `aria-current="location"`; active-stop changes call `history.replaceState`
  with `#<id>` (criterion 3.5). An initial hash naming a stop jumps there
  instantly once `ready`; anything else opens at the Gate (criterion 3.4).
- Announcer: debounced 600 ms; it announces only the latest stop
  (criterion 2.5).
- Motion toggle: `aria-pressed="true"` while motion is reduced; it sets the
  override in `core/motion` (criterion 15.2).
- The HUD background is translucent `--c-bg-deep` with `backdrop-filter:
  blur(10px)`, and solid where unsupported. Every control is at least
  44 × 44 px (criterion 17.2).

## 11. Layer designs

Each layer lives in `src/layers/<id>/` (`index.ts`, `<id>.css`, `<id>.math.ts`,
`<id>.math.test.ts`, `<id>.e2e.ts`) and follows §6. Constants are module-local
(`<id>.math.ts`), not config. Smoothing uses `damp()` from `core/depth.ts`, or
`gsap.quickTo`, so behavior does not depend on frame rate.

### 11.1 Pride (Superbia): the Mirror

- **Look:** an obsidian glass panel (layered dark gradients with faint
  reflections) in a gold frame (gradient border with an inner bevel). A diagonal
  sheen band crosses the glass. A gold spotlight (`mix-blend-mode: screen`,
  radial gradient) lights the glass, and a radial `mask-image` reveals the
  gilded inscription `INITIUM OMNIS PECCATI EST SUPERBIA` only inside it.
- **DOM:** `<div class="mirror" tabindex="0" role="group" aria-label="The Mirror"
  aria-describedby="pride-hint" data-test="mirror">` containing the frame, the
  sheen, the spotlight, and `<p class="mirror__inscription">` with the Latin
  text and a visually hidden translation. The text is always in the DOM, so
  screen readers can read it (criterion 7.5).
- **Mouse:** with `{ nx, ny } = pointer.local(stage)`, tilt
  `rotateX(−ny × 12°) rotateY(nx × 12°)` under `perspective(1200px)`, eased with
  `tau = 0.12 s`; the sheen moves opposite (`50% − nx × 40%`); the spotlight
  follows the pointer with `tau = 0.08 s`, radius 140 px (criteria 7.2, 7.3).
- **Touch:** each tap moves the spotlight to the tap point. After 3 s with no
  input the spotlight drifts on a slow Lissajous path
  (`x = sin(0.3t)`, `y = sin(0.47t)`, amplitude 30% of the mirror). Radius
  90 px below 600 px (criterion 7.4).
- **Keyboard:** focus expands the reveal to the whole mirror over 0.6 s and cues
  `chime`; blur returns to spotlight mode (criterion 7.5).
- **Reduced motion:** no tilt and no drift; the spotlight sits at the center
  with a radius of 60% of the mirror; focus reveals everything instantly
  (criterion 7.6).
- **Shared systems:** atmosphere `pointerGlow` 0.6 (from config); gold dust
  particles; cue `chime` on focus reveal.
- **Constants:** `MAX_TILT_DEG = 12`, `PERSPECTIVE_PX = 1200`,
  `SPOT_RADIUS_PX = 140` (90 narrow), `IDLE_DRIFT_MS = 3000`, `TILT_TAU = 0.12`,
  `SPOT_TAU = 0.08`.
- **Math and tests:** `tiltFor(nx, ny)` clamps to ±12° for any input;
  `sheenFor(nx)` has the opposite sign; `driftPath(t)` stays within ±1.
- **Hooks:** `[data-test="mirror"]` carries `data-reveal="spot|full"`;
  `--tilt-x` and `--tilt-y` are readable from its style.

### 11.2 Greed (Avaritia): the magnet

- **Look:** a vault of emerald velvet. A round gold button with a molten rim
  glows brighter at each level (`--greed-glow: level / 7`). A decorative stack
  of up to 7 gold coins (`aria-hidden="true"`) grows with the level. Sparks
  burst from the button.
- **DOM:** `<button type="button" class="magnet" data-test="magnet"
  aria-describedby="greed-hint"><span class="magnet__label">Take the Gold</span></button>`,
  `<p class="hoard"><span data-test="hoard">0</span> coins</p>`, and the root
  `data-level="0"`. Hoard announcements go through `ctx.announce`
  ("Hoard: 7 coins").
- **Mouse:** while the pointer is within 160 px of the button center,
  `gsap.quickTo` moves the button to `0.35 × v` and the label to `0.55 × v`
  (relative to rest; `v` = pointer − center; duration 0.3 s, `power3.out`).
  Leaving the radius springs both back with `elastic.out(1, 0.4)` over 0.9 s
  (criterion 8.2).
- **Activation (all inputs):** `nextGreed(level)`: below 7, `level + 1`, hoard
  `2^level − 1` (1, 3, 7, 15, 31, 63, 127), a spark burst of `6 × level`
  particles at `120 + 40 × level` px/s, glow up, cue `coin` at `+2 × level`
  semitones (criterion 8.3). At level 7 the 8th activation collapses: the coin
  stack falls and scatters, the glow drains, cue `collapse`, announce the
  `collapse` string, and reset level and hoard to 0 (criterion 8.4).
- **Touch:** no magnetic pull; tap activates (criterion 17.3).
- **Keyboard:** a native button, so Enter and Space activate (criterion 8.5).
- **Reduced motion:** no pull, no bursts, no falling stack; counter, glow and
  coin count still escalate and the collapse resets instantly (criterion 8.6).
- **Constants:** `MAGNET_RADIUS_PX = 160`, `BUTTON_PULL = 0.35`,
  `LABEL_PULL = 0.55`, `MAX_LEVEL = 7`.
- **Math and tests:** `magnetOffset(dx, dy)` is zero at and beyond 160 px and
  exactly the pull factors inside; `nextGreed` walks 1→7 then collapses to 0;
  `hoardFor(level) = 2 ** level − 1`.
- **Hooks:** root `data-level`, `[data-test="hoard"]` text, the magnet's
  transform.

### 11.3 Lust (Luxuria): aura and glass

- **Look:** velvet crimson depth with rose-quartz light. Three soft rings
  (120, 220 and 340 px radial gradients, `mix-blend-mode: screen`) breathe on a
  4 s cycle and trail the pointer. Three glass panes (`backdrop-filter:
  blur(18px) saturate(140%)`, gradient borders) slowly morph their 8-value
  `border-radius` on 6–9 s yoyo timelines, each with its own phase.
- **DOM:** `.aura` with `.aura__ring` × 3 (`aria-hidden="true"`,
  `data-test="ring-0..2"`); `.panes` with 3 panes `<div class="pane"
  tabindex="0" aria-describedby="lust-hint">` labeled with `pane1`–`pane3`.
- **Mouse:** ring `i` follows the pointer with per-frame factor
  `[0.18, 0.10, 0.06][i]` at 60 fps, converted to
  `1 − (1 − f)^(dt × 60)` so the trail is frame-rate independent
  (criterion 9.2). A pane within 200 px of the pointer bends toward it by
  `24 × (1 − d / 200)` px with a slight skew (criterion 9.3).
- **Touch and keyboard:** a tap, or focus on a pane, moves the aura target
  there; after 3 s with no input the aura orbits the stage center at 18% of the
  stage size, one turn per 12 s (criterion 9.4). Focus cues `glass`, at most once
  per 600 ms.
- **Fallback:** if `CSS.supports('backdrop-filter', 'blur(1px)')` is false or
  the device is low-power, the root gets `lust--flat` and the panes use layered
  gradients (criterion 9.5).
- **Reduced motion:** the aura rests at the center; no morphing, no bending, no
  breathing (criterion 9.6).
- **Constants:** `FOLLOW = [0.18, 0.10, 0.06]`, `BEND_MAX_PX = 24`,
  `BEND_RADIUS_PX = 200`, `IDLE_ORBIT_MS = 3000`, `ORBIT_PERIOD_S = 12`.
- **Math and tests:** `followFactor(f, dt)`: two half steps equal one full step
  within 1e-9; `bendOffset` is 0 beyond 200 px, at most 24 px, and grows as
  distance shrinks; `orbit(t)` has the right radius and period.
- **Hooks:** ring transforms, `.pane[data-bend]`, root class `lust--flat`.

### 11.4 Envy (Invidia): the watchers

- **Look:** dark slate with toxic jade light. A row of 5 SVG eyes (sclera,
  jade iris, pupil, eyelid path) above a row of 4 cards whose titles covet the
  other sins: Their Crown, Their Gold, Their Lover, Their Feast. A mimic ring
  copies the visitor's cursor from the other side of the stage. Glow is a
  jade `box-shadow` driven by `--glow`.
- **DOM:** `.eyes` (`aria-hidden="true"`, pupils `data-test="pupil-0..4"`);
  `.cards` with 4 `<article class="card" tabindex="0"
  aria-describedby="envy-hint">` each holding an `h3` from `card1`–`card4`.
- **Tracking:** each pupil moves toward the target (pointer, focused or hovered
  card center, or last tap) by `pupilOffset()`, clamped to 35% of the eye
  radius, eased with `tau = 0.1 s` (criterion 10.2).
- **Covet:** when card `i` is hovered or focused, cards `i − 1` and `i + 1`
  lean toward it (`rotateY(+6°)` on the left neighbor, `rotateY(−6°)` on the
  right; at most 6°), and `covet(i, glows)` moves 40% of card `i`'s glow to its
  neighbors, split evenly, keeping the total. Every pupil turns to card `i`, and
  the eyes cue `blink` at most once per second (criterion 10.3).
- **Blink:** each eye schedules its next blink `2 + 4 × rng()` seconds ahead;
  a blink closes the eyelid over 160 ms (criterion 10.4).
- **Mimic:** a faint jade ring (`aria-hidden="true"`, `data-test="mimic"`)
  copies the pointer mirrored across the stage's vertical center line
  (`x' = 2 × centerX − x`, same `y`), eased with `tau = 0.15 s`. It shows only
  for a fine pointer in full motion (criterion 10.7).
- **Touch:** pupils look at the last tap; tapping a card covets it; no mimic
  (criterion 10.5).
- **Reduced motion:** no blinks, no lean, no mimic; pupils jump to their
  target; glow transfer is still shown (criterion 10.6).
- **Constants:** `PUPIL_MAX = 0.35`, `LEAN_DEG = 6`, `COVET_SHARE = 0.4`,
  `BLINK_MIN_S = 2`, `BLINK_MAX_S = 6`, `BLINK_MS = 160`, `MIMIC_TAU = 0.15`.
- **Math and tests:** `pupilOffset` never exceeds 35% of the radius;
  `covet` conserves the total and moves exactly 40%; edge cards have one
  neighbor; `nextBlinkDelay(rng)` stays in [2, 6]; `mirrorX(x, centerX)`
  reflects correctly.
- **Hooks:** pupil transforms, `.card[data-glow]`, `.card[data-lean]`, the
  mimic's transform.

### 11.5 Gluttony (Gula): the feast

- **Look:** burnt amber light over dark rust. A row of 5 dishes (Bread, Wine,
  Honey, Marrow, Ash) as tall tiles with a drawn emblem each; a growing tile's
  description line appears; ash particles fall.
- **DOM:** `.feast` (flex row with fixed width, `flex-basis: 0` children) with
  5 `<button type="button" class="tile" aria-expanded="false"
  aria-describedby="gluttony-hint">` each holding a label and a description
  `<span class="tile__desc">` (from `dish1`–`dish5`, `desc1`–`desc5`).
- **Growth:** on hover or focus, the tile's `flex-grow` tweens from 1 to 4 over
  2.5 s (`power1.in`, slow then greedy); siblings keep `flex-grow: 1`, so they
  shrink and the row width stays fixed (criterion 11.2). `aria-expanded="true"`
  while grown.
- **Gulp:** at 4 shares the nearest neighbor (`i + 1`, or `i − 1` for the last
  tile) tweens to 0.25 share over 0.4 s and its label fades to `opacity: 0`
  (it stays in the accessibility tree); the eater bounces (`scale 1.03`), a
  crumb burst fires, and cue `gulp` plays (criterion 11.3).
- **Relax:** when hover and focus both leave, every tile returns to 1 share and
  full label opacity over 0.8 s (criterion 11.4).
- **Touch or narrow:** below 600 px or with a coarse pointer, the row becomes a
  column 480 px tall and growth acts on height; a tap toggles growth (one tile
  at a time) (criterion 11.5).
- **Reduced motion:** every change applies instantly, including the gulp
  (criterion 11.6).
- **Constants:** `GROW_SHARES = 4`, `GROW_S = 2.5`, `GULP_SHARE = 0.25`,
  `RELAX_S = 0.8`, `COLUMN_PX = 480`.
- **Math and tests:** `sharesAt(t)` is 1 at 0 and 4 at 2.5 s and monotonic;
  `gulpTarget(i, 5)` picks `i + 1`, except the last tile picks `i − 1`;
  `rowShares(grown, gulped)` returns the expected vector.
- **Hooks:** `.tile[data-share]` (2 decimals), `.tile[data-gulped]`,
  `aria-expanded`.

### 11.6 Wrath (Ira): strike and fracture

- **Look:** charcoal ground with magma light. The atmosphere's `heat` (1.0)
  adds rising shimmer; the heading gets an SVG heat-haze filter
  (`feTurbulence` + `feDisplacementMap`, scale 6, base frequency animated)
  (criterion 12.2). Fractures are SVG polylines: a thin white-hot core plus a
  wider, low-opacity glow stroke.
- **DOM:** `.wrath` filling the showcase as the strike surface, a
  `<button type="button" class="strike" data-test="strike"
  aria-describedby="wrath-hint">Strike</button>`, and
  `<svg class="fractures" aria-hidden="true">`. The module adds the
  `wrath-haze` class to its own section's `h2`.
- **Strike (click or tap on the surface, or the button):** if the rate limiter
  allows it (at most 3 strikes in any 1 s window), shake `ctx.frame` with
  `shakeKeyframes()` (6 steps, decaying from 8 px, 300 ms total), draw a
  fracture from the impact point (the stage center ± 10% for the button) with
  5–8 segments, ±25° jitter and 2–4 branches (120–320 px long, inside the
  stage), animating `stroke-dashoffset` over 180 ms; burst 24 embers; call
  `atmosphere.pulse(0.12, point)` for a local glow (never full screen); cue
  `strike` (criterion 12.3).
- **Cooling:** stroke color goes white-hot `#fff3e0` → `--s-accent` →
  `#2a2220` over 2.2 s, then fades out over 0.4 s (2.6 s in all) (criterion
  12.4). At most 8 fractures exist; the oldest is removed first (criterion 12.5).
- **Flash safety:** the limiter caps strikes at 3 per second; no element larger
  than the fracture strokes changes brightness; the pulse is local and at most
  0.15; transitions into and out of Wrath are blends, not flashes
  (criterion 12.5).
- **Touch:** a tap strikes at the tap point; `click` is used, so swipes scroll
  and do not strike.
- **Reduced motion:** no shake, no haze, no heat shimmer; fractures appear fully
  drawn, then cool and fade (criterion 12.6).
- **Constants:** `SHAKE_MS = 300`, `SHAKE_PX = 8`, `MAX_STRIKES = 3`,
  `WINDOW_MS = 1000`, `MAX_FRACTURES = 8`, `COOL_S = 2.2`, `FADE_S = 0.4`.
- **Math and tests:** `createRateLimiter(3, 1000)` allows 3, blocks the 4th
  inside the window, allows again after it; `fracturePath(rng, origin, bounds)`
  stays in bounds with the segment and branch counts above;
  `shakeKeyframes(rng)` never exceeds 8 px or 300 ms.
- **Hooks:** `[data-test="fracture"]` count, root `data-strikes`.

### 11.7 Sloth (Acedia): frozen, heavy, and the way out

- **Look:** abyssal indigo with ash-grey light; frost creeps in from the screen
  edges (atmosphere `frost` 1.0); 6 translucent ice shards (clipped polygons
  with inner highlights) hang in the stage; snow falls slowly. A large,
  decorative lament line ("Now we are sullen in this sable mire.") sits behind
  the content (`aria-hidden="true"`).
- **DOM:** `.shards` (`aria-hidden="true"`, `data-test="shard-0..5"`),
  `.lament` (`data-test="lament"`), and `<div class="sloth__controls">` with
  `<button type="button" data-test="rest">Rest</button>` and
  `<button type="button" data-test="ascend">Ascend Back to Surface</button>`,
  both with `aria-describedby="sloth-hint"`.
- **Shards:** each shard moves toward the pointer (or the last touch point) plus
  its formation offset on an over-damped spring, `x'' = −6(x − target) − 7x'`,
  integrated with semi-implicit Euler in steps of at most 1/120 s. Because
  `c² = 49 > 4k = 24`, it never overshoots; it takes about 4 s to settle within
  2% (criterion 13.2).
- **Slow type:** on `enter`, SplitText splits the heading, epigraph and body
  into words, which fade from 0 to 1 staggered across 5 s (criterion 13.3).
  After 8 s with no input the lament line fades toward 30% opacity over 4 s;
  any input restores it over 1.5 s. Readable text never fades after the
  fade-in (criterion 13.4).
- **Heavy scroll and HUD:** the core reads Sloth's config (`hud.damping` 1.2 s,
  `scroll.lerp` 0.05) when Sloth is active; the module adds nothing
  (criterion 13.5).
- **Rest:** sets `ctx.time.setScale(0.25)`, relabels the button "Wake", cues
  `rest`, and sets root `data-resting="true"`. "Wake" or any scroll restores
  scale 1 and cues `wake` (criterion 13.6). Leaving Sloth also restores scale 1.
- **Ascend:** calls `ctx.navigation.ascend()` (§10.1): a 5 s climb while the HUD
  counts back down, then focus on the Gate heading and the return line
  (criterion 13.7).
- **Reduced motion:** shards stay at their formation; no word fade and no
  lament fade; Ascend is instant (criterion 13.8).
- **Constants:** `K = 6`, `C = 7`, `MAX_STEP_S = 1 / 120`, `FADE_IN_S = 5`,
  `IDLE_MS = 8000`, `LAMENT_MIN = 0.3`, `REST_SCALE = 0.25`.
- **Math and tests:** `springStep()` step response never exceeds the target;
  `settleTime(6, 7, 0.02)` is at least 2 s; `isOverdamped(6, 7)` is true.
- **Hooks:** shard transforms, `[data-test="lament"]` opacity, root
  `data-resting`.

## 12. Atmosphere and particles

### 12.1 Atmosphere (`gfx/atmosphere.ts`, GLSL in `atmosphere.*.glsl`, imported with `?raw`)

- A fixed, full-viewport `<canvas class="atmosphere" aria-hidden="true">` behind
  all content. OGL `Renderer`, a full-screen `Triangle`, one `Program`.
- Render scale 0.6: the drawing buffer is `viewport × min(devicePixelRatio, cap)
  × 0.6`, with cap 1.5 on desktop and 1 on mobile (coarse pointer or narrower
  than 600 px); CSS scales it to the viewport (criterion 18.3).
- Uniforms: `uTime`, `uResolution`, `uPointer` (0–1), `uColorDeep` (`bgDeep`),
  `uColorMid` (`surface`), `uColorAccent`, `uSmoke`, `uHeat`, `uFrost`,
  `uGrain`, `uVignette`, `uSpeed`, `uPointerGlow`, `uPulse` (x, y, strength ≤ 0.15).
  Values come from `blendStops(a, b, t)` each frame (§8.3).
- Fragment shader (`mediump`): domain-warped fBm smoke (4 octaves desktop,
  3 mobile) tinted from deep to mid; heat adds vertical shimmer
  (`uv.x += sin(uv.y × 40 + t × 6) × 0.003 × heat`) and a hot glow rising from
  the bottom edge; frost adds crystalline noise edges that grow inward from the
  borders, tinted cold; film grain; vignette; a soft pointer light in the accent
  color scaled by `pointerGlow`; and a local pulse bloom with a radius of 15% of
  the short side.
- Reduced motion: no loop; one frame is drawn per active-stop change with
  `uTime` fixed, using that stop's values (criterion 15.3).
- Paused while `document.hidden` (criterion 18.3).
- Fallback (criterion 18.4): when `?nogl` is set, context creation fails, the
  shader fails to compile, or `webglcontextlost` fires and no
  `webglcontextrestored` arrives within 2 s, the canvas is hidden and
  `.atmosphere-fallback` shows layered radial gradients from `--c-bg-deep`,
  `--c-surface` and `--c-accent`, which follow the theme transition. A later
  restore rebuilds the program and hides the fallback.

### 12.2 Particles (`gfx/particles.ts`)

- A fixed `<canvas class="particles" aria-hidden="true">` above the atmosphere
  and below content, `pointer-events: none`, DPR capped like the atmosphere.
- A preallocated pool sized to the cap: 160 desktop, 60 mobile, halved on
  low-power devices (criterion 18.6). `burst()` takes only free slots.
- Kinds (from config): `ember` rises and flickers, drawn additively; `dust`
  floats and twinkles; `mote` drifts as soft circles; `spore` wanders on slow
  sine paths; `ash` falls with a wobble; `snow` falls slowly. Bursts are radial
  sparks.
- On an active-stop change, live particles finish their lives and new ones
  spawn with the new kind, so the change is gradual.
- Reduced motion: a still field is drawn once per stop and never moves
  (criterion 1.6).
- Seeded with `core/rng.ts` (mulberry32) so tests and captures repeat.

## 13. Audio (`src/audio/`)

- **Bus (`bus.ts`, Task 8):** `createCueBus()` returns `{ cue(name, o),
  setSink(sink) }`. Until the engine attaches a sink, cues are dropped. Layers
  only ever talk to the bus.
- **Engine (`engine.ts`, Task 16):** created on page load without an
  `AudioContext`. The first press of the Sound toggle creates the context inside
  the click handler (autoplay policy) and resumes it (criterion 14.1).
- **Graph:** drone voices and cue voices (each voice gain at most 0.3) → mix
  bus → limiter (`DynamicsCompressorNode`: threshold −6 dB, knee 0, ratio 20,
  attack 0.003 s, release 0.25 s) → clipper (`WaveShaperNode` with the
  two-point curve `[-1, 1]` and `oversample: 'none'`) → master `GainNode`
  (0.126 = −18 dBFS) → destination. The limiter shapes peaks musically, but it
  is not the guarantee: Web Audio's compressor adds makeup gain, and two drones
  mid-crossfade plus several cues can sum past 1.0. The clipper is the
  guarantee: a WaveShaper maps every input below −1 to −1 and above +1 to +1,
  so the master's input never exceeds 1.0 and the output never exceeds
  0.126, or −18 dBFS (criterion 14.6).
- **Peak test:** `engine.test.ts` (fake context) asserts the topology: every
  source reaches the destination only through limiter → clipper → master, the
  clipper curve is `[-1, 1]`, and the master gain is at most 0.126.
  `tests/e2e/audio.spec.ts` calls `window.__inferno.measureAudioPeak()`, which
  builds the same graph in an `OfflineAudioContext` (real Chromium audio code),
  renders the worst case for 6 s (two drones mid-crossfade plus every cue at
  once at maximum pitch and gain), and returns the peak absolute sample; the
  test requires at most 0.126.
- **Drone (`voices.ts`):** two oscillators (sawtooth at `root`, triangle at
  `1.5 × root`) detuned by ± `detune` cents, plus white noise from an
  `AudioBuffer` filled by `rng` (synthesized, not a file) through a bandpass,
  all through a lowpass at `cutoff` whose frequency an LFO at `lfo` Hz moves by
  ±30%.
- **Crossfade:** on active-stop change the new voice ramps 0 → 1 and the old one
  1 → 0 with `linearRampToValueAtTime` over 2 s; the old voice then stops and
  disconnects (criterion 14.3).
- **Cues (criterion 14.4):**

| Cue | Recipe |
|---|---|
| descend | Low swell and a falling noise sweep, 1.2 s |
| chime | Bell: sine partials 1, 2.76 and 5.4 × 660 Hz, 1.5 s decay |
| coin | Metallic ping: square wave through a 2.4 kHz bandpass, 0.25 s, pitch from the option |
| collapse | Descending noise rumble, 1.5 s |
| glass | Sines at 1,800 and 2,700 Hz, 0.6 s ring |
| blink | Soft filtered-noise tick, 40 ms |
| gulp | Sine dropping 180 → 60 Hz, 0.3 s |
| strike | Noise burst plus a 60 Hz thump, 0.4 s |
| rest | Filtered-noise sigh, 2 s |
| wake | Rising soft tone, 0.8 s |
| ascend | Rising shimmer, 5 s |

- **Toggle (in the HUD controls, Task 16):** `<button type="button"
  aria-pressed="false" data-test="sound-toggle">Sound</button>`. On: create or
  resume the context, start the active drone. Off: ramp the master to 0 over
  0.3 s, then suspend. The state is never stored (criterion 14.2).
- **Visibility:** hidden → `suspend()`; visible with sound on → `resume()`
  (criterion 14.5).
- **Unsupported:** with neither `AudioContext` nor `webkitAudioContext`, the
  toggle is disabled and reads "Sound unavailable" (criterion 14.7). A rejected
  `resume()` turns the toggle off and announces "Sound could not start".

## 14. Accessibility

- `<html lang="en">`, a descriptive `<title>`, one `h1` (the Gate), one `h2`
  per layer, `h3` inside showcases; landmarks `header` (HUD), `nav`, `main`,
  `footer`; each section is labeled by its heading (criterion 16.1).
- The skip link is the first focusable element and targets `main#descent`.
  Tab order follows the DOM: skip link, HUD readout and navigation, controls,
  then each section's showcase controls in order. Jumps move focus to headings
  (`tabindex="-1"`). No element traps focus (criterion 16.2).
- Decorative canvases, ornaments, eyes, shards, the lament line and the scroll
  cue are `aria-hidden="true"` (criterion 16.3).
- Contrast is enforced by the config validator for palettes and checked by axe
  in the rendered page (criteria 16.4, 16.6).
- Every showcase's focusable elements reference the layer's instruction line
  with `aria-describedby` (criterion 16.5).
- Keyboard map: Pride, Tab to the mirror (focus reveals); Greed, Enter or Space
  on the button; Lust, Tab across panes (focus draws the aura); Envy, Tab across
  cards (focus covets); Gluttony, Tab across dishes (focus feeds); Wrath, Enter
  or Space on Strike; Sloth, Enter or Space on Rest/Wake and Ascend.
- The native cursor stays visible; no `cursor: none` anywhere (criterion 16.7).
- Text uses `rem` sizes and survives 200% zoom without loss of content.
- Motion: §7.1, §15 below, and each layer's reduced-motion variant. Flashing:
  §11.6.

## 15. Responsive layout

| Range | Layout |
|---|---|
| 360–599 px | HUD as a compact top bar with the Layers menu; header above showcase in one column; showcase sizes scaled down (mirror 86vw, cards in a 2 × 2 grid, Gluttony column, smaller eyes) |
| 600–1023 px | HUD readout top left, depth rail on the right; header above showcase, both centered |
| 1024 px and up | Two columns inside each stage: header and hint on the left (5/12), showcase on the right (7/12) |

- Stages use `height: 100svh` with a `100vh` fallback; ScrollTrigger ignores
  mobile toolbar resizes (criterion 17.4).
- Coarse-pointer variants: §11 and criterion 17.3. Interactive surfaces use
  `touch-action: pan-y`.
- No element is wider than the viewport at 360 px; the e2e suite checks
  `document.documentElement.scrollWidth <= innerWidth` on every stop
  (criterion 17.1).

## 16. Performance

| Budget | Limit | Enforced by |
|---|---|---|
| JavaScript | ≤ 150 KB gzip (1 KB = 1,024 bytes), all `dist/**/*.js` | `npm run size` in CI |
| Fonts | ≤ 250 KB, all `dist/**/*.woff2` | `npm run size` in CI |
| Raster images | none (`png`, `jpg`, `jpeg`, `gif`, `webp`, `avif`, `bmp`) in `dist/` | `npm run size` in CI |
| Frame rate | 60 fps mid-range laptop; ≥ 50 fps mid-range phone (10 s average per stop) | manual, `?debug=fps` (Task 19, Claude phase P5) |
| Particles | 160 desktop, 60 mobile, halved on low-power devices | `particles.math.ts` tests |

- One loop (§3.3). Modules update only while active or adjacent; inactive
  sections get `data-active="false"`, which pauses their CSS animations.
- Per frame: read rects once, write only transforms, opacity and custom
  properties; text nodes change only when their rounded value changes.
- Fonts: `src/styles/fonts.css` declares `@font-face` rules for the latin
  subset only, pointing at the `*-latin-*.woff2` files inside each Fontsource
  package's `files/` folder (Cinzel and JetBrains Mono upright, Cormorant
  Garamond upright and italic), with `font-display: swap`. If the total exceeds
  250 KB, drop JetBrains Mono to a single static weight first.
- Shader cost: render scale, octave count and DPR caps (§12.1). Task 19 may add
  an adaptive step: if the 10 s average falls below 50 fps, lower the render
  scale to 0.45 and halve the particle cap.
- `will-change` only on elements that animate while their layer is active.

## 17. Errors and fallbacks

| Failure | Detection | Behavior |
|---|---|---|
| Invalid config | `validateStops` at startup; `validate.test.ts` | Throw `ConfigError` naming stop and field; CI fails |
| Layer module missing | Registry discovery | Sigil fallback, no console output |
| Layer module throws | `try/catch` around lifecycle calls | One `console.error`, cleanup, sigil fallback, other stops unaffected |
| WebGL unavailable, `?nogl`, compile error | Context or program creation | CSS gradient atmosphere |
| WebGL context lost | `webglcontextlost` | Fallback; resume if restored within 2 s |
| `backdrop-filter` unsupported | `CSS.supports` | Lust flat panes; solid HUD |
| Fonts fail to load | `font-display: swap` | Fallback stacks: Georgia, serif / ui-monospace, monospace |
| Web Audio unavailable | Feature detection | Toggle disabled, "Sound unavailable" |
| `resume()` rejected | Promise rejection | Toggle off, announce "Sound could not start" |
| Lenis or ScrollTrigger setup throws | `try/catch` in `core/scroll` | Native scroll and no pinning; everything else keeps full motion |
| Unknown hash | Hash parse | Open at the Gate |
| JavaScript disabled | `<noscript>` | A short static description of the project and its credits |

## 18. Testing strategy

- **Unit (Vitest, node environment; files that need a DOM start with
  `// @vitest-environment happy-dom`):** config validation, color and
  contrast, math, rng, theme tokens, motion resolution, depth interpolation and
  formatting, choreography math, atmosphere blending, particle caps, registry
  with fake modules (missing, throwing, neighbor-only updates), audio engine
  with a fake `AudioContext`, each layer's `<id>.math.ts`, and the size budget.
- **End-to-end (Playwright against `npm run preview` on port 4173):** two
  projects, `desktop` (Chromium, 1440 × 900) and `mobile` (Pixel 7 emulation,
  Chromium). Cross-cutting specs in `tests/e2e/`: `smoke`, `descent`, `theme`,
  `scroll`, `hud`, `atmosphere`, `gate`, `registry`, `audio`, `responsive`,
  `a11y`. Each layer's own spec is `src/layers/<id>/<id>.e2e.ts`.
- **Helpers (`tests/e2e/helpers.ts`):** `gotoStop(page, id, { motion })` loads
  `/?debug=test#<id>`, emulates the motion preference, and awaits
  `window.__inferno.ready`; `axeScan(page)` fails on serious or critical
  violations; `countAudioContexts(page)` installs an init script that wraps the
  `AudioContext` constructor; `sampleStyle(locator, prop, ms)` samples a
  computed style over time for physics checks.
- **Capture:** `npm run capture` runs `tests/capture/capture.spec.ts` with
  `playwright.capture.config.ts` and writes
  `artifacts/screenshots/<project>/<stop>-<motion>.png` (git-ignored); CI
  uploads them.
- **Manual (recorded by Claude in phase reports):** frame rate per stop on real
  hardware, craft review from screenshots and the live page, a screen-reader
  spot check, and real touch devices.
- **What CI cannot judge:** frame rate and visual quality. Those go to Claude's
  phase reports and the owner's gates (§21).

## 19. Build, CI and deploy

| Script | Command |
|---|---|
| `dev` | `vite` |
| `build` | `vite build` |
| `preview` | `vite preview --port 4173 --strictPort` |
| `lint` | `eslint .` |
| `typecheck` | `tsc --noEmit` |
| `test` | `vitest run` |
| `test:e2e` | `playwright test` |
| `size` | `node scripts/size.mjs` |
| `capture` | `playwright test -c playwright.capture.config.ts` |
| `verify` | `npm run lint && npm run typecheck && npm run test && npm run build && npm run size && npm run test:e2e` (every CI check, in CI's order; CI then runs `capture` as an artifact step, which is not a check) |

- `vite.config.ts`: `base: process.env.BASE_PATH ?? '/'`, `build.target:
  'es2022'`, Vitest `include: ['src/**/*.test.ts', 'scripts/**/*.test.ts']`.
- `playwright.config.ts`: `testMatch: ['tests/e2e/**/*.spec.ts',
  'src/layers/**/*.e2e.ts']`, `webServer: { command: 'npm run preview', port:
  4173, reuseExistingServer: !process.env.CI }`.
- `tsconfig.json`: `strict`, `noUncheckedIndexedAccess`, `types:
  ['vite/client']`.
- ESLint flat config with `typescript-eslint` recommended rules and
  `no-console: ['error', { allow: ['error'] }]`.
- `.github/workflows/ci.yml`:
  - `verify` job on `pull_request` and on `push` to `main`: checkout,
    `actions/setup-node` (Node 24, npm cache), `npm ci`,
    `npx playwright install --with-deps chromium`, then the `verify` checks
    (lint, typecheck, test, build, size, `test:e2e`), then the `capture`
    artifact step; upload `playwright-report` and
    `artifacts/screenshots` with `if: always()`.
  - `deploy` job on `push` to `main` only, `needs: verify`, permissions
    `pages: write` and `id-token: write`, environment `github-pages`: build with
    `BASE_PATH=/${{ github.event.repository.name }}/` (use `/` for a
    `<owner>.github.io` repository), then `actions/configure-pages`,
    `actions/upload-pages-artifact` (`dist`), `actions/deploy-pages`
    (criterion 19.4).
- Repository settings (owner, once): Pages source "GitHub Actions"; optionally
  require the `verify` check before merging.
- `.gitignore` ignores `node_modules`, `dist`, `artifacts`, `test-results`,
  `playwright-report`, and keeps `.kiro/` tracked.

## 20. Licenses and credits

| Item | License | Credit in README |
|---|---|---|
| Project code | MIT (`LICENSE`) | — |
| GSAP | GSAP Standard "no charge" license | GreenSock / Webflow |
| Lenis | MIT | darkroom.engineering |
| OGL | Unlicense | Nathan Gordon |
| Vite, Vitest | MIT | — |
| Cinzel | OFL-1.1 | Natanael Gama |
| Cormorant Garamond | OFL-1.1 | Christian Thalmann |
| JetBrains Mono | OFL-1.1 | JetBrains |
| *Inferno*, tr. H. W. Longfellow (1867) | Public domain | Project Gutenberg text |
| Ecclesiasticus 10:15 (Vulgate) | Public domain | — |

All visuals are generated by code and all sound is synthesized, so there are no
other assets to license.

## 21. Agent workflow

- **Kiro:** `tasks.md` is the build plan. One task is one pull request.
- **KiroCrew:** `crew-plan.md` tells `kirocrew-team-lead` how to dispatch the
  tasks (waves, file ownership, budgets, acceptance objects, gates). The
  steering docs in `.kiro/steering/` load into every Kiro and KiroCrew session.
- **Claude:** `verification.md` defines independent checks for the spec, a
  single PR, a phase, and the final build. Claude writes a report; it never
  edits the code.
- **Gates:** at the end of each phase the lead opens a `human_approval` item.
  The owner runs Claude in `phase` mode, reads the report, and approves or sends
  findings back as new work.
- **Checkouts:** the owner's folder belongs to the owner. The lead and every
  worker clone `nhatphanhk/hell` into a folder of their own, so parallel tasks
  never share a working tree.
