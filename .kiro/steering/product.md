# Product: Inferno UI, The Seven Sins Descent

A single-page, static web experience for the Kiro Halloween Hackathon,
Costume Contest category. The visitor scrolls from a title screen at the
surface down through 7 layers of Hell, one per deadly sin. A fixed HUD shows
depth (m), temperature (°C) and the active sin, and jumps to any layer.

Source of truth, in order: `.kiro/specs/seven-sins-descent/brief.md` (the
owner's request), then `requirements.md`, `design.md`, `tasks.md`.

## What matters most

1. Visual craft and a haunting atmosphere.
2. Custom micro-interactions: one signature interaction per layer.
3. Typography.
4. Seamless transitions.

There is no backend: no accounts, analytics, storage or external requests.

## The stops

| # | Stop | Palette | Signature |
|---|------|---------|-----------|
| 0 | Gate (Surface) | ember on ash | flickering title, smoke, embers, "Begin Descent" |
| 1 | Pride (Superbia) | obsidian, gold | Mirror tilts toward the cursor; gold spotlight reveals an inscription |
| 2 | Greed (Avaritia) | emerald, molten gold | magnetic button; hoard and sparks escalate, then collapse |
| 3 | Lust (Luxuria) | crimson, rose quartz | trailing aura; morphing glass that bends toward you |
| 4 | Envy (Invidia) | jade, slate | eyes track you; cards covet each other's focus; a mimic mirrors your cursor |
| 5 | Gluttony (Gula) | amber, rust | tiles swell on hover and swallow their neighbors |
| 6 | Wrath (Ira) | magma, charcoal | heat haze; strikes shake the stage and leave cooling fractures |
| 7 | Sloth (Acedia) | indigo, ash | over-damped ice, slow type, Rest/Wake, Ascend Back to Surface |

Depth steps by 666 m to 4,662 m. Temperature starts at 18 °C and rises
111, 222, 333, 444, 555, 616, 666 °C. Sloth looks frozen even though it is the
hottest reading.

## Non-negotiables

- Sound is off on every visit; no `AudioContext` exists until the visitor turns
  sound on. All sound is synthesized.
- Every effect has a reduced-motion variant; the HUD "Reduce motion" toggle
  overrides the OS setting for the visit.
- Keyboard, screen reader, touch and 360 px phones all work.
- 60 fps on a mid-range laptop, at least 50 fps on a mid-range phone.
- Budgets: JS at most 150 KB gzip, fonts at most 250 KB, no raster images.
- No full-screen flashes; Wrath allows at most 3 strikes per second.
- Runs with `npm ci && npm run dev`; deploys as static files to GitHub Pages.

## Tone and copy

Literary, ominous, a little playful. Epigraphs come from Longfellow's
translation of the *Inferno* (public domain); keep the canto and line
references. Body copy is short. Instructions are plain and say how to use mouse,
touch and keyboard. All copy lives in `src/config/`.

## Out of scope

Backend, saved settings, analytics, user content, image, video or audio files,
3D models, and any third-party service at runtime.
