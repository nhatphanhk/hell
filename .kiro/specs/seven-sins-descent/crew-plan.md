# Crew plan: building Inferno UI with KiroCrew

A `kirocrew-team-lead` runs the 19 tasks in `tasks.md` with up to 3
`kirocrew-worker` sessions at once, in the GitHub repository
`nhatphanhk/hell`. Workers load `.kiro/steering/` from their clone;
`crew-worker.md` there is their rulebook.

## Before kickoff (owner, once)

1. Done: the repository https://github.com/nhatphanhk/hell exists and `main`
   holds this spec.
2. Install the GitHub CLI and sign in on this machine, then restart the
   terminal and the KiroCrew app so `gh` is on PATH:
   ```
   winget install --id GitHub.cli -e
   gh auth login       # GitHub.com, HTTPS, sign in with a browser
   gh auth setup-git   # git push uses the same login
   ```
3. Settings → Pages → Source: "GitHub Actions". After Task 1 merges you may
   protect `main` and require the `verify` check.
4. Optional: run Claude in `spec` mode again (`verification.md`).

## Kickoff message (paste into a kirocrew-team-lead chat)

```
Goal: build "Inferno UI: The Seven Sins Descent" in GitHub repo nhatphanhk/hell.
First clone it into a folder of your own:
  gh repo clone nhatphanhk/hell hell-lead
Read the spec there: .kiro/specs/seven-sins-descent/brief.md is my ask,
verbatim; tasks.md is the plan; follow crew-plan.md.
Done when: Tasks 1-19 are merged to main with green CI and I have approved
gates P1-P5.
Concurrency cap: 3. One work item per task, in the waves of crew-plan.md,
each dispatched to kirocrew-worker with agent_kind "template" and seeded with
the crew-plan.md template. Each worker clones the repo into its own folder.
Acceptance per task: {"kind":"pr_merged","pr":"TBD","repo":"nhatphanhk/hell"}.
Promote the PR number when the worker reports it. When gh pr checks is green,
record the decision (PR, head SHA, reason) and run
gh pr merge <n> --squash --delete-branch --repo nhatphanhk/hell.
Red CI goes back to the same worker.
Gates: after each phase create a human_approval item (P1-P5) and dispatch
nothing it blocks until I approve. I review every phase with Claude using
verification.md; that report is the independent review for the round, so do
not dispatch extra reviewer items unless I ask.
Ask me before any new dependency, config or copy change, or edit outside a
task's Owns list.
```

## Waves

| Wave | Tasks | Starts when |
|---|---|---|
| 1 | T1 → T2 → T3, one at a time | kickoff; each after the previous merges; then gate P1 |
| 2 | T4 → T5 → T6 → T7 → T8, one at a time | P1 approved; then gate P2 |
| 3 | Pool T9–T16, 3 at a time, in order 9, 10, 11, 12, 13, 14, 15, 16 | P2 approved; P3 opens when T9–T12 merge, P4 when T13–T16 merge; P3 does not hold back T13–T16 |
| 4 | T17 → T18 → T19, one at a time | P3 and P4 approved; then gate P5 |

## Items

Full Owns lists are in `tasks.md`; the pool's lists never overlap.

| Task | Title | Budget | Owns (summary) |
|---|---|---|---|
| 1 | Walking skeleton: tooling, CI and deploy | 60m | root configs, `.github/`, `scripts/`, `index.html`, `public/`, `src/main.ts`, smoke and helpers specs, `tests/capture/`, README, LICENSE |
| 2 | Centralized config and the static descent | 75m | `src/config/`, `core/color`, `core/math`, `core/theme` (`tokensFor`), `ui/render.ts`, `styles/layers.css`, `main.ts`, descent spec |
| 3 | Design tokens, theming, typography and motion mode | 75m | `core/theme`, `core/motion`, `core/active-stop`, 4 style files, `main.ts`, theme spec |
| 4 | Scroll engine and shared choreography | 130m | `core/ticker`, `pointer`, `scroll`, `debug`, `ui/choreography.math`, `ui/layer-shell`, `main.ts`, scroll spec, `tests/e2e/helpers.ts` |
| 5 | Depth HUD and layer navigation | 100m | `core/depth`, `ui/hud.ts`, `styles/hud.css`, `main.ts`, hud spec, `tests/capture/` |
| 6 | Atmosphere shader and fallback | 120m | `core/debug`, `gfx/atmosphere*`, `styles/atmosphere.css`, `main.ts`, atmosphere spec |
| 7 | Particles and the Entry Gate | 90m | `core/rng`, `gfx/particles*`, `ui/gate.ts`, `styles/gate.css`, `main.ts`, gate spec |
| 8 | Layer contract, registry and cue bus | 75m | `layers/types`, `registry`, `fallback`, `audio/bus.ts`, `main.ts`, registry spec |
| 9 | Pride: the Mirror | 90m | `src/layers/pride/**` |
| 10 | Greed: the magnet | 75m | `src/layers/greed/**` |
| 11 | Lust: aura and glass | 90m | `src/layers/lust/**` |
| 12 | Envy: the watchers | 90m | `src/layers/envy/**` |
| 13 | Gluttony: the feast | 75m | `src/layers/gluttony/**` |
| 14 | Wrath: strike and fracture | 90m | `src/layers/wrath/**` |
| 15 | Sloth: frozen weight, Rest and Ascend | 90m | `src/layers/sloth/**` |
| 16 | Procedural audio engine and Sound toggle | 120m | `src/audio/**`, `ui/hud.ts`, `styles/hud.css`, `main.ts`, audio spec |
| 17 | Cross-layer visual blending | 90m | `src/gfx/`, `core/`, `ui/`, `styles/`, transitions spec |
| 18 | Responsive and accessibility tuning | 90m | `src/**`, responsive and a11y specs |
| 19 | Performance pass and release | 120m | any path, README, perf spec |

Total budget: 1,745 minutes. Every task item uses the acceptance object
`{"kind":"pr_merged","pr":"TBD","repo":"nhatphanhk/hell"}`.

## Gates

Each gate is an item with acceptance `{"kind":"human_approval"}`. The owner
runs Claude in an up-to-date checkout (`git pull` first).

| Gate | Opens when | Owner runs | Blocks |
|---|---|---|---|
| P1 | T1–T3 merged | `claude "Verify mode=phase P1 per .kiro/specs/seven-sins-descent/verification.md"` | Wave 2 |
| P2 | T4–T8 merged | same with `P2` | Wave 3 |
| P3 | T9–T12 merged | same with `P3` | Wave 4 |
| P4 | T13–T16 merged | same with `P4` | Wave 4 |
| P5 | T17–T19 merged | same with `mode=final` | submission |

When a report says FAIL, the lead turns each blocker or major finding into a
fix item (`Fix P<n> <check ID>: …`, `pr_merged`, Owns = the files involved),
and the owner runs Claude again before approving.

## Seed template

```
budget: <N>m
Task <N> of .kiro/specs/seven-sins-descent/tasks.md in nhatphanhk/hell: "<title>".
First: gh repo clone nhatphanhk/hell hell-task-<N>, and work only in that folder.
The owner's ask is brief.md (verbatim). Follow .kiro/steering/crew-worker.md.
Owns: <the task's Owns list>. Change nothing else except your checkbox in tasks.md.
Done: the task's Tests and Demo pass, npm run verify is green, and a non-draft
PR titled "Task <N>: <title>" with evidence is open. Report its number with
work_report (pr). The lead merges; never merge it yourself.
Observable outcome: <the task's Demo line>.
```

## Rules for the lead

- During the pool only Task 16 may touch `src/main.ts`, `src/ui/hud.ts` and
  `src/styles/hud.css`.
- Merge only green PRs, squash only, never force-push `main`.
- When two PRs conflict, the later one rebases; a conflict in a path the worker
  does not own comes back as `blocked`, and you decide who changes it.
- Workers' `question` reports about dependencies, config or copy, or Owns go to
  the owner; decide the rest yourself and record it.
