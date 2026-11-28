# Brief: Inferno UI — The Seven Sins Descent

This file is the source of truth for what the owner asked for. Every other spec
file traces back to it. Agents: when a spec file and this brief disagree, the
brief wins; report the conflict instead of picking silently.

## 1. Original request (verbatim)

> Create a complete project spec for "Inferno UI: The Seven Sins Descent", an interactive web experience built for the Kiro Halloween Hackathon (Costume Contest category).
>
> ### Core Concept
>
> The user descends from the surface through 7 distinct layers of Hell, each representing one of the Seven Deadly Sins. Because this is for the "Costume Contest" category, visual craft, haunting atmosphere, custom micro-interactions, typography, and seamless transitions are the highest priorities over backend complexity.
>
> ### Tech Stack & Architecture Freedom
>
> - Do NOT restrict yourself to a default stack. In `design.md`, propose the most effective frontend stack, rendering engine, animation library, or graphics approach (e.g., DOM/CSS + GSAP, WebGL/Three.js/Shaders, HTML5 Canvas, Svelte, React, Astro, or vanilla Web APIs) that maximizes visual wow-factor while remaining realistic to build cleanly within a hackathon timeline.
>
> - Explicitly explain your architectural trade-offs and ensure the final project is easy to run locally and deploy as a static web app.
>
> ### Functional Requirements
>
> 1. **Entry Gate (Hero Section):** Atmospheric title screen with ambient particle/environmental effects and a "Begin Descent" CTA.
>
> 2. **Persistent Depth HUD (Navigation):** Fixed progress indicator showing current depth (in meters), rising temperature (°C), active sin name, and interactive navigation to jump directly to any layer.
>
> 3. **Modular Layer Architecture:** A scalable, data-driven architecture (centralized layer configuration for themes, copy, depth, and palette) where all 7 layers share smooth scroll/transition choreography while hosting a unique signature interaction per sin:
>
>    - **Layer 1 - Pride (Superbia):** Royal obsidian & gold palette; perspective-reactive "Mirror" showcase with a dynamic cursor-tracking golden spotlight.
>
>    - **Layer 2 - Greed (Avaritia):** Deep emerald & molten gold; magnetic CTA that pulls toward the cursor and triggers escalating wealth/spark feedback on interaction.
>
>    - **Layer 3 - Lust (Luxuria):** Velvet crimson & rose quartz; hypnotic cursor-following aura and fluid, morphing glass/liquid surfaces.
>
>    - **Layer 4 - Envy (Invidia):** Toxic jade & dark slate; reactive "Watcher/Mimic" UI where visual elements subtly track the cursor or covet focus from neighboring elements.
>
>    - **Layer 5 - Gluttony (Gula):** Burnt amber & dark rust; expanding/devouring UI elements that greedily consume space on hover and displace nearby content.
>
>    - **Layer 6 - Wrath (Ira):** Magma red & charcoal; heat-distortion aesthetics, click-triggered micro screen-shake, and glowing fracture effects.
>
>    - **Layer 7 - Sloth (Acedia):** Frozen abyssal indigo & muted ash; intentionally heavy, damped, sluggish physics, slow-fading typography, and a "Rest / Ascend Back to Surface" control.
>
> 4. **Audio & Accessibility:** Optional procedural/ambient soundscape (strictly muted by default with an explicit toggle), responsive layout across desktop and mobile, smooth 60fps rendering, and graceful fallback for `prefers-reduced-motion`.
>
> ### Spec Structure Instructions
>
> Break `tasks.md` into incremental, vertical milestones:
>
> - Phase 1: Architecture bootstrap, design tokens/theming system, typography, and centralized sin configuration.
>
> - Phase 2: Persistent Depth HUD, Entry Gate, and base layer transition choreography.
>
> - Phase 3: Signature interactive showcases for Layers 1–4.
>
> - Phase 4: Signature interactive showcases for Layers 5–7 + optional ambient audio toggle.
>
> - Phase 5: Cross-layer visual blending, responsive tuning, and performance optimization.

## 2. Decisions log

### Round 1 (owner's answers, verbatim: "1. a / 2. a / 3. a / 4. Make docs for agent in kiro crew")

| # | Question | Answer | Meaning |
|---|---|---|---|
| 1 | How should the descent move between layers? | a | Continuous scroll. Each layer pins a full-screen stage while the user scrolls through it; depth and temperature follow scroll position; transitions play forward and backward with the scroll. No snapping. |
| 2 | Build budget | a | About 1 week, solo. One shared background shader with per-layer settings, crossfades between layers, simple particles, trimmed Phase 5. |
| 3 | Spec package contents | a | Kiro-native spec in `.kiro/specs/seven-sins-descent/`: `requirements.md` (EARS), `design.md`, `tasks.md`. |
| 4 | (owner addition) | "Make docs for agent in kiro crew" | Docs that let KiroCrew agents build the project. |

### Round 2 (owner's answers, verbatim: "1. a / 2. a / 3. a / 4. I have claude t verify your work so make file to agent can check your work")

| # | Question | Answer | Meaning |
|---|---|---|---|
| 1 | Form of the KiroCrew docs | a | Four steering docs in `.kiro/steering/` (`product.md`, `tech.md`, `structure.md`, `crew-worker.md`) plus `crew-plan.md` in this folder. |
| 2 | How KiroCrew verifies each work item | a | One GitHub PR per task. CI runs typecheck, lint, unit tests, build, size budget and a Playwright smoke test with an axe scan. A task is done when its PR merges; the lead merges PRs once checks are green. Each phase ends with a `human_approval` gate. Needs the repo `owner/name` and `gh` signed in. |
| 3 | Design research sources | a | Fontsource fonts bundled with the site (OFL), quotes from Longfellow's public-domain translation of Dante's *Inferno*, shader-generated textures instead of image files, official GSAP / Lenis / OGL docs. |
| 4 | (owner addition) | "I have claude t verify your work so make file to agent can check your work" | `verification.md` (Claude's checklist, modes `spec`, `pr`, `phase`, `final`) plus a root `CLAUDE.md` pointer. |

### Round 3

The owner approved the implementation plan with "Hãy thực hiện chạy" ("Go ahead and run it").

### Round 4

- The owner gave the repository: https://github.com/nhatphanhk/hell (`nhatphanhk/hell`). It already had an MIT `LICENSE` and a one-line `README.md`; both are kept.
- Claude's spec verification (`docs/verification/2026-11-28-spec.md`) returned FAIL on S-04, S-13 and S-16, plus minor findings. The spec was revised to fix all of them. One change goes beyond a pure fix: Envy gained a "mimic" (criterion 10.7), the reviewer's optional suggestion for the brief's "Watcher/Mimic" wording. The owner can drop it.
- The KiroCrew lead could not start: no git repository, no `gh`, and it was not running in the spec folder. The kickoff now has the lead and each worker clone the repository into a folder of their own.

### Assumptions the owner left in place

- A `kirocrew-team-lead` runs the build with at most 3 workers at once.
- Parallel workers never edit the same file. The layer config is written once in Phase 1; each sin's interaction code lives in its own folder, which the app discovers automatically.
- Temperature keeps rising at every layer as the brief says, including Sloth. Sloth keeps its frozen look (frost in the shader, ice palette) even though it is the hottest reading.
- The stack proposed in the first reply: Vite + strict TypeScript with no UI framework, GSAP 3.15 (ScrollTrigger, SplitText), Lenis 1.3 smooth scroll on native scroll, one OGL WebGL canvas for the atmosphere, Web Audio API synthesis with no audio files, static deploy to GitHub Pages.

## 3. Open items the spec could not verify

| Item | Why | Where it is handled |
|---|---|---|
| Current Kiroween / Costume Contest rules (for example whether the public repo must contain the `.kiro/` folder) | The Devpost site returned HTTP 403 when the spec was written. | Task 19 submission checklist: read the official rules page and update the README before submitting. |
| Exact wording of the Longfellow quotes | Project Gutenberg returned HTTP 503 when the spec was written; the quotes in `design.md` §9 are from memory. | Task 2: check every epigraph against the Gutenberg text and correct the wording; keep the canto and line references. |
