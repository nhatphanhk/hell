# Requirements Document

## Introduction

Inferno UI: The Seven Sins Descent is a single-page, static web experience for
the Kiro Halloween Hackathon, Costume Contest category. The visitor starts at a
title screen on the surface and scrolls down through 7 layers of Hell, one per
deadly sin. A fixed HUD shows depth, temperature and the active sin, and jumps
to any layer. Each layer shares the same scroll choreography and hosts one
signature interaction.

The Costume Contest judges craft, so visual quality, atmosphere,
micro-interactions, typography and transitions come first. There is no backend.
The owner's original request is in [brief.md](./brief.md); every requirement
below traces to it, and the brief wins any conflict.

Scope decisions from the owner (see `brief.md` §2): continuous scroll with
pinned stages and no snapping, a one-week solo build budget, a Kiro-native spec,
KiroCrew agent docs, and a verification guide for Claude.

## Glossary

- **System**: the Inferno UI web app and its repository.
- **Stop**: one of the 8 navigable positions: the Gate (Surface) and Layers 1–7.
- **Gate**: the entry section at the surface (stop 0).
- **Layer**: one of the 7 sin sections (stops 1–7), in this order: Pride, Greed, Lust, Envy, Gluttony, Wrath, Sloth.
- **Stage**: the full-viewport container inside a stop's section; pinned while the user scrolls through the layer.
- **Showcase**: a layer's signature interactive element, rendered by that layer's module into the stage.
- **Layer progress**: 0 to 1 scroll progress through a layer's pinned range.
- **Reading point**: the scroll position where the HUD shows a stop's exact values: scroll position 0 for the Gate; layer progress 0.2 for a layer (its section top in reduced motion).
- **Active stop**: the stop whose section crosses the vertical center of the viewport.
- **Motion mode**: `full` or `reduced`.
- **Fine pointer / coarse pointer**: the result of the `(pointer: fine)` / `(pointer: coarse)` media queries.
- **Low-power device**: a device reporting `navigator.hardwareConcurrency` of 4 or fewer, or `navigator.deviceMemory` of 4 or less.
- **Config**: the modules in `src/config/` that describe every stop.
- **Layer module**: a folder `src/layers/<id>/` whose `index.ts` implements the layer contract in `design.md` §6.
- **Sigil fallback**: the placeholder a showcase slot shows when its layer module is missing or has crashed.
- **Cue**: a named sound event a layer sends to the audio engine.
- **Input**: pointer movement, a tap, a click, a key press, or a scroll.

## Requirements

### Requirement 1: Entry Gate

**User Story:** As a visitor, I want an atmospheric title screen with a clear way in, so that the experience sets its tone before I start.

#### Acceptance Criteria

1. WHEN the page loads THE System SHALL show the Gate as a full-viewport section with the title "Inferno UI", the subtitle "The Seven Sins Descent", the epigraph "All hope abandon, ye who enter in!" with the source "Inferno III.9", and a "Begin Descent" control.
2. WHILE the Gate is the active stop and motion mode is full THE System SHALL animate drifting smoke in the atmosphere and rising ember particles within the caps of criterion 18.6.
3. WHEN the user activates "Begin Descent" by click, tap, Enter or Space THE System SHALL scroll to the Pride reading point with the jump timing of criterion 3.2 and then move keyboard focus to the Pride heading.
4. WHILE web fonts are loading THE System SHALL render all text in a fallback font (`font-display: swap`) so that no text is invisible.
5. WHILE the scroll position is less than 10% of the viewport height THE System SHALL show a scroll cue at the bottom of the Gate, and hide it beyond that point.
6. WHILE motion mode is reduced THE System SHALL show the Gate with a static atmosphere frame, motionless particles and a static scroll cue, and THE System SHALL make "Begin Descent" jump instantly.

### Requirement 2: Persistent Depth HUD

**User Story:** As a visitor, I want to always see how deep I am, how hot it is and which sin I am in, so that the descent feels like a journey through real places.

#### Acceptance Criteria

1. THE System SHALL show a fixed HUD at every viewport size with the active stop's English and Latin names, its depth in meters and its temperature in °C, and at the Gate THE System SHALL show "Surface", "0 m" and "18 °C".
2. WHILE the scroll position is between two consecutive reading points THE System SHALL show depth and temperature interpolated linearly between those two stops' configured values.
3. WHEN the scroll position rests at a stop's reading point THE System SHALL show that stop's configured depth and temperature exactly, formatted as "4,662 m" and "666 °C" with tabular (fixed-width) digits.
4. THE System SHALL state each stop's depth and temperature as plain text inside its section, so the values are available without the HUD.
5. WHEN the active stop changes THE System SHALL announce "Now entering <Name>, <Latin name>" (at the Gate: "Now at the Surface") through a polite live region, at most once per 600 ms, announcing only the latest stop.
6. THE System SHALL ease the displayed HUD values toward their targets with the active stop's configured damping time (0.15 s by default, 1.2 s in Sloth), and WHILE motion mode is reduced THE System SHALL show the targets without easing.

### Requirement 3: Layer Navigation

**User Story:** As a visitor, I want to jump straight to any layer, so that I can revisit a favorite sin or skip ahead.

#### Acceptance Criteria

1. THE System SHALL provide HUD links to all 8 stops in descent order, each labeled with the stop's name and depth, and SHALL mark the active stop's link with `aria-current="location"`.
2. WHEN the user activates a stop link THE System SHALL scroll to that stop's reading point over min(3.0 s, 0.9 s + 0.3 s × (stops travelled − 1)) and then move keyboard focus to that stop's heading, and WHILE motion mode is reduced THE System SHALL make the jump instant. (The 3.0 s cap guards future stops; with 8 stops the longest jump is 7 stops, 2.7 s.)
3. WHERE the viewport is narrower than 600 px THE System SHALL collapse the stop links behind a menu button that exposes `aria-expanded`, and WHEN the menu is open and the user presses Escape THE System SHALL close it and return focus to the menu button.
4. WHEN the page loads with a URL hash naming a stop (`#surface`, `#pride` … `#sloth`) THE System SHALL open at that stop's reading point without animation, and IF the hash names no stop THEN THE System SHALL open at the Gate.
5. WHEN the active stop changes THE System SHALL write its id to the URL hash with `history.replaceState`, adding no history entry and causing no scroll.

### Requirement 4: Centralized Layer Configuration

**User Story:** As a developer, I want every stop described in one typed config, so that I can change themes, copy, depth and palette in one place and add a layer without touching shared code.

#### Acceptance Criteria

1. THE System SHALL define the Gate and all 7 layers in the config, each entry holding: id, order, English and Latin names, depth, temperature, a 7-color palette, a typography voice, atmosphere parameters, particle parameters, audio drone parameters, HUD damping, scroll smoothing, and copy (kicker, title, epigraph with source, body text, interaction instruction, and every visible string the showcase uses).
2. THE System SHALL derive the rendered sections, theme tokens, HUD values, navigation, atmosphere, particles and audio drones from the config, with no stop-specific values hard-coded elsewhere, and THE System SHALL keep each layer module's interaction tuning constants inside that module's own folder.
3. IF the config fails validation (a missing or empty field, a duplicate id, orders other than 0–7, depth or temperature not strictly increasing, `ink` or `inkMuted` below 4.5:1 or `accent` below 3:1 against the stop's `bg`, `ink` or `inkMuted` below 4.5:1 against its `surface`, or an epigraph without a source) THEN THE System SHALL fail the config unit test and throw at startup with an error naming the stop id and the field.
4. WHEN a folder `src/layers/<id>/` whose `index.ts` implements the layer contract exists for a configured layer id THE System SHALL mount it into that layer's showcase slot with no edits to shared files.
5. IF a layer module is missing, or throws during mount, enter, leave or update, THEN THE System SHALL show the sigil fallback in that layer's showcase slot, log one console error when it threw, and keep every other stop working.

### Requirement 5: Design Tokens, Theming and Typography

**User Story:** As a visitor, I want each layer to look and read like its own place, so that the descent feels crafted rather than recolored.

#### Acceptance Criteria

1. THE System SHALL expose every palette color and typography voice value of the active stop as CSS custom properties on the root element, generated from the config.
2. WHEN the active stop changes THE System SHALL transition the theme colors over 1.2 s, and WHILE motion mode is reduced THE System SHALL apply the change instantly.
3. THE System SHALL self-host Cinzel, Cormorant Garamond and JetBrains Mono from Fontsource packages (SIL Open Font License) and SHALL make no request to a third-party origin at runtime.
4. THE System SHALL render each stop's heading and body text in the typography voice from its config (font family, weight, letter spacing, case and italic).
5. THE System SHALL show a focus indicator at least 2 px thick on every focusable element, in the active stop's accent color, with at least 3:1 contrast against the background.

### Requirement 6: Shared Scroll and Transition Choreography

**User Story:** As a visitor, I want the descent to flow as one continuous, cinematic scroll, so that moving between sins feels seamless.

#### Acceptance Criteria

1. THE System SHALL render the Gate and the 7 layers as sections of one continuous page in descent order.
2. WHILE motion mode is full THE System SHALL pin each layer's stage for 150% of the viewport height and drive its entry (layer progress 0–0.2), middle (0.2–0.8) and exit (0.8–1.0) animations from the scroll position, reversing them when the user scrolls up.
3. WHILE the scroll position moves from one stop's reading point to the next THE System SHALL blend the atmosphere colors and parameters between the two stops' config values as a continuous, monotonic function of the scroll position, with no hard cut.
4. WHILE motion mode is full THE System SHALL smooth wheel scrolling with the active stop's configured smoothing (Lenis lerp 0.1 by default, 0.05 in Sloth) and SHALL keep keyboard scrolling, anchor links, the scrollbar and touch scrolling working.
5. WHILE motion mode is reduced THE System SHALL use native scrolling with no pinning and no scroll-driven animation, showing each section in normal document flow.

### Requirement 7: Layer 1, Pride (Superbia)

**User Story:** As a visitor, I want to admire myself in a golden mirror that reacts to me, so that Pride feels vain, regal and seductive.

#### Acceptance Criteria

1. THE System SHALL render the Pride layer in its obsidian and gold palette with a "Mirror" showcase: a framed reflective panel holding a hidden gilded inscription.
2. WHEN a fine pointer moves over the Pride stage THE System SHALL tilt the Mirror in 3D toward the pointer by at most 12° per axis and move the Mirror's sheen highlight in the opposite direction.
3. WHEN a fine pointer moves over the Pride stage THE System SHALL move a golden spotlight with the pointer, lighting the Mirror and revealing the inscription only inside the spotlight.
4. WHERE the pointer is coarse THE System SHALL move the spotlight to each tap point, and WHEN no input arrives for 3 s THE System SHALL let the spotlight drift across the Mirror on a looping path whose cycle lasts at least 10 s.
5. WHEN the Mirror receives keyboard focus THE System SHALL light the whole Mirror and reveal the full inscription, and THE System SHALL keep the inscription text available to screen readers at all times.
6. WHILE motion mode is reduced THE System SHALL show the Mirror without tilt or drift, with the spotlight fixed at its center.

### Requirement 8: Layer 2, Greed (Avaritia)

**User Story:** As a visitor, I want a button that tempts me and pays out more each time, so that Greed feels addictive until it all collapses.

#### Acceptance Criteria

1. THE System SHALL render the Greed layer in its deep emerald and molten gold palette with a magnetic "Take the Gold" button and a hoard counter.
2. WHEN a fine pointer is within 160 px of the button's center THE System SHALL pull the button 35% and its label 55% of the way toward the pointer, and WHEN the pointer leaves that radius THE System SHALL spring both back to rest.
3. WHEN the user activates the button below level 7 THE System SHALL raise the greed level by one, set the hoard to 2^level − 1 coins, burst 6 × level sparks, set the glow to level / 7 of its maximum, and raise the coin cue by 2 semitones per level.
4. WHEN the user activates the button at level 7 (the 8th activation) THE System SHALL play a collapse effect, return the level and hoard to 0, and announce the collapse.
5. WHEN the button has keyboard focus and the user presses Enter or Space THE System SHALL behave as for a click, and THE System SHALL announce each new hoard value through a polite live region.
6. WHILE motion mode is reduced THE System SHALL keep the button still and skip spark bursts, while the hoard counter and glow still escalate.

### Requirement 9: Layer 3, Lust (Luxuria)

**User Story:** As a visitor, I want a glow that follows me and surfaces that melt toward me, so that Lust feels hypnotic and fluid.

#### Acceptance Criteria

1. THE System SHALL render the Lust layer in its velvet crimson and rose quartz palette with an aura and a group of glass panes.
2. WHEN the pointer moves over the Lust stage THE System SHALL make an aura of 3 rings follow it, each ring trailing further behind than the one before.
3. WHILE motion mode is full THE System SHALL morph each glass pane's outline continuously on its own 6–9 s cycle, and WHEN the pointer is within 200 px of a pane THE System SHALL bend that pane toward the pointer by at most 24 px, in proportion to closeness.
4. WHEN the user taps the stage or focuses a pane THE System SHALL move the aura to that point, and WHEN no input arrives for 3 s THE System SHALL let the aura orbit the stage center once every 12 s.
5. IF the browser does not support `backdrop-filter`, or the device is low-power, THEN THE System SHALL render the panes with layered gradients instead of a live blur.
6. WHILE motion mode is reduced THE System SHALL show the aura at the stage center and the panes static.

### Requirement 10: Layer 4, Envy (Invidia)

**User Story:** As a visitor, I want the page to watch me and covet what I look at, so that Envy feels uneasy and jealous.

#### Acceptance Criteria

1. THE System SHALL render the Envy layer in its toxic jade and dark slate palette with a row of watching eyes above a row of cards.
2. WHEN the pointer moves THE System SHALL turn each eye's pupil toward it, keeping the pupil within 35% of the eye's radius from the eye's center.
3. WHEN a card is hovered or receives focus THE System SHALL lean each neighboring card toward it by at most 6°, transfer 40% of that card's glow to its neighbors, and turn every pupil toward that card.
4. WHILE motion mode is full THE System SHALL make each eye blink at its own random interval of 2–6 s.
5. WHERE the pointer is coarse THE System SHALL turn the pupils toward the last tap point.
6. WHILE motion mode is reduced THE System SHALL not blink the eyes or lean the cards, and SHALL move the pupils to their targets without easing.
7. WHILE motion mode is full and the pointer is fine THE System SHALL show a faint "mimic" mark that mirrors the pointer's position across the Envy stage's vertical center line.

### Requirement 11: Layer 5, Gluttony (Gula)

**User Story:** As a visitor, I want elements that swell and swallow their neighbors when I linger, so that Gluttony feels greedy for space.

#### Acceptance Criteria

1. THE System SHALL render the Gluttony layer in its burnt amber and dark rust palette with a row of 5 tiles of fixed total width.
2. WHEN a tile is hovered or receives focus THE System SHALL grow it from 1 to 4 shares of the row over 2.5 s, shrinking the other tiles so the row width stays fixed.
3. WHEN a growing tile reaches 4 shares THE System SHALL "gulp" its nearest neighbor: shrink that neighbor to 0.25 share and fade its label to invisible while keeping the label in the accessibility tree.
4. WHEN hover and focus both leave the growing tile THE System SHALL return every tile to 1 share over 0.8 s.
5. WHERE the pointer is coarse or the viewport is narrower than 600 px THE System SHALL stack the tiles vertically in a 480 px column and toggle a tile's growth with a tap.
6. WHILE motion mode is reduced THE System SHALL apply the size changes instantly.

### Requirement 12: Layer 6, Wrath (Ira)

**User Story:** As a visitor, I want to strike the screen and watch it crack and burn, so that Wrath feels violent without hurting anyone.

#### Acceptance Criteria

1. THE System SHALL render the Wrath layer in its magma red and charcoal palette with a "Strike" button in the stage.
2. WHILE Wrath is the active stop and motion mode is full THE System SHALL show heat distortion in the atmosphere and a heat-haze ripple on the Wrath heading.
3. WHEN the user clicks or taps the Wrath stage, or activates the "Strike" button, THE System SHALL shake the stage for at most 300 ms with at most 8 px displacement and draw a glowing fracture from the impact point (the stage center for the button).
4. WHEN a fracture has been drawn THE System SHALL cool its glow from white-hot through the accent color to charcoal and fade it out over 2–3 s.
5. THE System SHALL register at most 3 strikes in any 1 s window, keep at most 8 fractures (removing the oldest first), and never flash the full screen, staying within WCAG 2.3.1 (Three Flashes or Below Threshold), including during transitions into and out of Wrath.
6. WHILE motion mode is reduced THE System SHALL skip the shake, the heat distortion and the heat haze, and show fractures without the draw animation.

### Requirement 13: Layer 7, Sloth (Acedia)

**User Story:** As a visitor, I want the bottom of Hell to feel heavy, frozen and reluctant, and to offer me rest or a way back up, so that the descent ends with a clear exit.

#### Acceptance Criteria

1. THE System SHALL render the Sloth layer in its frozen abyssal indigo and muted ash palette, with frost in the atmosphere and drifting ice shards in the stage.
2. WHEN the pointer moves over the Sloth stage THE System SHALL move the ice shards toward it on an over-damped spring (stiffness k = 6, damping c = 7) that never overshoots and takes at least 2 s to settle.
3. WHEN Sloth becomes the active stop THE System SHALL fade its text in word by word over 5 s.
4. WHEN no input arrives for 8 s THE System SHALL fade the decorative lament line (hidden from assistive technology) toward 30% opacity, and WHEN input resumes THE System SHALL restore it, while readable text stays at full opacity.
5. WHILE Sloth is the active stop THE System SHALL use the Sloth HUD damping (1.2 s) and scroll smoothing (0.05) from the config.
6. WHEN the user activates "Rest" THE System SHALL slow ambient animation, particles and the atmosphere to time scale 0.25 and relabel the control "Wake", and WHEN the user activates "Wake" or scrolls THE System SHALL restore time scale 1.
7. WHEN the user activates "Ascend Back to Surface" THE System SHALL scroll to the Gate over 5 s while the HUD counts depth and temperature back down, then move focus to the Gate heading and show the line "Thence we came forth to rebehold the stars." (Inferno XXXIV.139).
8. WHILE motion mode is reduced THE System SHALL not drift the shards, SHALL show all text at full opacity, and SHALL make Ascend instant.

### Requirement 14: Optional Procedural Audio

**User Story:** As a visitor, I want an ambient soundscape I can choose to turn on, so that I control whether the experience makes noise.

#### Acceptance Criteria

1. WHEN a visit starts THE System SHALL keep sound off, SHALL NOT create an `AudioContext` until the user turns sound on, and SHALL NOT persist the sound choice between visits.
2. THE System SHALL provide a "Sound" toggle button in the HUD that exposes its state with `aria-pressed`.
3. WHILE sound is on THE System SHALL play the active stop's synthesized drone, and WHEN the active stop changes THE System SHALL crossfade to the new stop's drone over 2 s.
4. WHILE sound is on, WHEN a layer sends a cue (`descend`, `chime`, `coin`, `collapse`, `glass`, `blink`, `gulp`, `strike`, `rest`, `wake`, `ascend`) THE System SHALL play a synthesized sound for it lasting between 40 ms and 5 s (design.md §13 lists each cue).
5. WHEN the page becomes hidden THE System SHALL suspend audio, and WHEN it becomes visible again with sound on THE System SHALL resume it.
6. THE System SHALL synthesize all sound with the Web Audio API, load no audio files, and keep the peak level of the master output at or below −18 dBFS under any combination of drones and cues.
7. IF the Web Audio API is unavailable THEN THE System SHALL disable the Sound toggle and label it "Sound unavailable".

### Requirement 15: Motion Preferences

**User Story:** As a visitor who is sensitive to motion, I want a calm version of the experience, so that I can enjoy it without discomfort.

#### Acceptance Criteria

1. WHEN the page loads THE System SHALL set motion mode to reduced if `prefers-reduced-motion: reduce` matches, and to full otherwise.
2. THE System SHALL provide a "Reduce motion" toggle button in the HUD, with `aria-pressed="true"` while motion mode is reduced, that overrides the OS setting for the rest of the visit.
3. WHILE motion mode is reduced THE System SHALL disable smooth scrolling, pinning, scroll-driven animation, ambient and idle animation, particle motion, screen shake and parallax, and show a static atmosphere frame for each stop.
4. WHEN motion mode changes, through the OS setting or the toggle, THE System SHALL apply the new mode without a reload and keep the current stop in view.
5. THE System SHALL give every layer showcase a reduced-motion variant that keeps its interaction understandable (criteria 7.6, 8.6, 9.6, 10.6, 11.6, 12.6 and 13.8).

### Requirement 16: Accessibility

**User Story:** As a keyboard or screen-reader user, I want to travel the whole descent and use every interaction, so that the experience is not only for mouse users.

#### Acceptance Criteria

1. THE System SHALL use landmarks (`header` for the HUD, `nav` for the stop links, `main`, `footer`), one `h1` on the Gate and one `h2` per layer, and SHALL label each section by its heading.
2. THE System SHALL make every control reachable and operable by keyboard in a logical order with no keyboard trap, and SHALL provide a skip link to the main content as the first focusable element.
3. THE System SHALL hide decorative canvases, ornaments and duplicated decorative text from assistive technology with `aria-hidden="true"`.
4. THE System SHALL give text at least 4.5:1 contrast (3:1 for text 24 px and larger, and for UI component boundaries) against the background it sits on.
5. THE System SHALL show a one-line instruction next to each showcase that explains its interaction for mouse, touch and keyboard, linked to the showcase with `aria-describedby`.
6. WHEN axe-core scans any stop at desktop and mobile sizes in both motion modes THE System SHALL report no serious or critical violations.
7. THE System SHALL keep the native cursor visible and SHALL draw custom cursor effects only in addition to it.

### Requirement 17: Responsive Layout

**User Story:** As a phone or tablet user, I want the descent to fit my screen and respond to touch, so that it works away from a desktop.

#### Acceptance Criteria

1. THE System SHALL lay out every stop for widths of 360–599 px, 600–1023 px, and 1024 px and above, with no horizontal scrolling at 360 px.
2. THE System SHALL make every touch target at least 44 × 44 CSS px.
3. WHERE the pointer is coarse THE System SHALL replace hover and pointer tracking with each layer's tap variant (Pride 7.4, Greed: tap activates with no magnetic pull, Lust 9.4, Envy 10.5, Gluttony 11.5, Wrath: tap strikes per 12.3, Sloth: shards follow the last touch point) without blocking vertical scroll gestures.
4. THE System SHALL size stages with `svh` units so that mobile browser toolbars showing or hiding do not resize or jump the pinned stages.
5. WHEN the viewport is resized or rotated THE System SHALL recompute the scroll layout and keep the current stop in view.

### Requirement 18: Performance

**User Story:** As a visitor, I want every effect to run smoothly, so that the craft is not undermined by stutter.

#### Acceptance Criteria

1. WHILE motion mode is full THE System SHALL render at 60 fps on a mid-range laptop and at least 50 fps on a mid-range phone, measured as the 10 s average on each stop with the `?debug=fps` overlay.
2. THE System SHALL run all per-frame work from one `requestAnimationFrame` loop (the GSAP ticker) and call per-frame updates only for the active stop and its neighbors.
3. THE System SHALL render the atmosphere at a 0.6× render scale with the device pixel ratio capped at 1.5 on desktop and 1 on mobile, and SHALL pause it while the page is hidden.
4. IF WebGL is unavailable, the `?nogl` flag is set, or the WebGL context is lost and not restored within 2 s, THEN THE System SHALL show a CSS gradient atmosphere and keep every stop fully usable.
5. THE System SHALL ship at most 150 KB of gzipped JavaScript and at most 250 KB of fonts and no raster images, and IF a budget is exceeded THEN THE System SHALL fail the `size` check in CI.
6. THE System SHALL cap live particles at 160 on desktop and 60 on mobile, and halve both caps on low-power devices.
7. WHEN the URL contains `?debug=fps` THE System SHALL show an overlay with the current frame rate and the 10 s average.

### Requirement 19: Local Run, Build and Static Deploy

**User Story:** As the developer and as a judge, I want the project to run with two commands and deploy as static files, so that it is easy to try and to host.

#### Acceptance Criteria

1. WHEN a developer runs `npm ci` and then `npm run dev` on Node 22.13 or a later 22.x, 24.x or 26.x release THE System SHALL start a local dev server with no other setup.
2. WHEN `npm run build` runs THE System SHALL emit a static site in `dist/` that works when served from the base path given by the `BASE_PATH` environment variable (default `/`).
3. WHEN a pull request is opened or updated, or main is pushed, THE System SHALL run CI with lint, typecheck, unit tests, build, the size check, and Playwright end-to-end tests with axe scans, and SHALL upload the screenshots and the Playwright report as artifacts.
4. WHEN main is pushed and the CI checks pass THE System SHALL deploy `dist/` to GitHub Pages.
5. THE System SHALL provide `npm run verify`, which runs every CI check (lint, typecheck, unit tests, build, size, end-to-end tests) in CI's order on a developer machine; screenshot capture is an artifact step, not a check, and runs separately with `npm run capture`.
6. THE System SHALL include an MIT `LICENSE`, a README covering run, build, deploy, credits and licenses for fonts, libraries and quotes, and how Kiro was used, and the committed `.kiro/` folder.

### Requirement 20: Agent-Ready Documentation

**User Story:** As the owner, I want KiroCrew agents to build the project from the spec and Claude to check their work, so that I can run the build as a team and trust the result.

#### Acceptance Criteria

1. THE System SHALL include four steering docs in `.kiro/steering/` (`product.md`, `tech.md`, `structure.md`, `crew-worker.md`), each at most 4,000 characters, which Kiro and KiroCrew agents load automatically.
2. THE System SHALL include `crew-plan.md` of at most 8,000 characters with setup steps, a kickoff message for `kirocrew-team-lead`, the task waves, a budget and owned paths for every task, acceptance objects using only the `pr_merged` and `human_approval` kinds, and gates P1–P5.
3. THE System SHALL assign file ownership so that no two tasks that can run at the same time own the same path.
4. THE System SHALL include `verification.md` with the modes `spec`, `pr`, `phase` and `final`, a report template and read-only rules, and a root `CLAUDE.md` that points Claude to it.
5. THE System SHALL keep secrets, tokens and machine-specific absolute paths out of every doc.
