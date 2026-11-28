# Tech

Stack (details and versions in `design.md` §2): Vite 8 and strict TypeScript 6
with no UI framework; GSAP 3.15 (ScrollTrigger, SplitText, ticker); Lenis 1.3
(smooth wheel on native scroll); OGL 1.0 (one full-screen shader); a 2D canvas
for particles; Web Audio synthesis. Fonts: Fontsource Cinzel, Cormorant
Garamond and JetBrains Mono, latin subset, self-hosted. Tests: Vitest 5 with
happy-dom, Playwright 1.65 with `@axe-core/playwright`. Node 22.13 or a later
22.x, 24.x or 26.x release (CI uses 24).

## Commands

```
npm ci
npm run dev          # dev server
npm run build        # static build to dist/ (BASE_PATH sets the base path)
npm run preview      # serve dist/ on http://localhost:4173
npm run lint         # eslint
npm run typecheck    # tsc --noEmit
npm run test         # vitest run
npm run test:e2e     # playwright test (desktop and mobile projects)
npm run size         # budget check over dist/
npm run capture      # screenshots to artifacts/screenshots/
npm run verify       # every CI check in CI's order: lint, typecheck, test,
                     # build, size, test:e2e (CI then runs capture, which is
                     # an artifact step, not a check)
```

## Rules

- No new dependency without the lead's approval.
- One animation loop: add per-frame work through `core/ticker`; never start
  your own `requestAnimationFrame`.
- Per frame, read layout once; write only `transform`, `opacity` and custom
  properties; change text only when its value changes.
- All stop data and copy come from `src/config/`. A layer's interaction
  constants live in its own `<id>.math.ts`.
- Pure logic goes in `*.math.ts` or `core/` modules with unit tests; DOM
  behavior is tested with Playwright.
- Every animation has a reduced-motion path (`ctx.motion.reduced`,
  `html[data-motion]`).
- Touch: never `preventDefault` on touch moves; use `touch-action: pan-y` and
  `click` for taps, so vertical scrolling always works.
- Never hide the native cursor. No full-screen flash.
- No console output except `console.error` for real errors (ESLint enforces it).
- No runtime requests except same-origin assets; no audio or raster image files.
- Budgets: JS at most 150 KB gzip, fonts at most 250 KB; `npm run size` fails CI.
- Use the seeded `core/rng` wherever tests or screenshots depend on randomness.
- Scripts run on Windows and Linux: write them in Node, never bash-only.
- TypeScript `strict` and `noUncheckedIndexedAccess`; no `any` without a
  comment saying why.

## Test hooks

- `?debug=test` exposes `window.__inferno`; its full `InfernoTestApi`
  interface is in `design.md` §7.8.
- `?nogl` forces the CSS atmosphere; `?debug=fps` shows the frame-rate overlay;
  `?break=<id>` makes a layer module throw on mount.
- Elements that tests read carry `data-test`; state is exposed as `data-*`
  attributes.
- `tests/e2e/helpers.ts`: `axeScan` and `countAudioContexts` (Task 1),
  `gotoStop` and `sampleStyle` (Task 4).
