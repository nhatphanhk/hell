# Crew worker guide

For every KiroCrew worker and every Kiro session that runs a task from
`.kiro/specs/seven-sins-descent/tasks.md`.

## Your task

- Your task is one entry in `tasks.md`. Its Objective, Tests and Demo define
  done. Its Owns list is the only set of paths you may change; you may also
  tick your own checkbox in `tasks.md`.
- The spec is the visual brief. Build to the `design.md` sections your task
  cites; do not stop to ask for mockups. Where the spec is ambiguous, choose
  the reading that best serves `brief.md`, list it under "Assumptions" in the
  PR, and keep going.
- If the spec is wrong or contradicts itself, or you need a path outside Owns,
  a new dependency, or a config or copy change, report `question` with your
  recommendation. Do not work around ownership.

## Branch and pull request

- Work in your own clone (`gh repo clone nhatphanhk/hell hell-task-<N>`),
  never in another session's folder or the owner's checkout.
- Branch `task-<N>-<slug>` from the latest `main`. One task per PR.
- Title `Task N: <title>`. Open it non-draft (`gh pr create` without `--draft`).
- Body sections: Summary; Requirements (IDs); How to test; Demo; Evidence (the
  `npm run verify` summary, screenshots or the CI `screenshots` artifact);
  Assumptions; Not done and risks.
- Report the PR number through `work_report` (`pr`). Never merge your own PR;
  the lead merges it when CI is green.

## Done means

1. `npm run verify` passes locally.
2. Every test the task lists exists and passes; new pure logic has unit tests.
3. The demo works on `npm run preview` in both motion modes, on desktop and in
   the `mobile` Playwright project.
4. axe reports no serious or critical violations on the stops you touched.
5. No console errors, no new dependency, no change outside Owns.
6. CI is green on the PR and the branch is rebased on `main`.

## Look at your work

Tests prove the code runs, not that it looks right. Run
`npm run build && npm run preview`, open `http://localhost:4173/#<stop>`, and
capture your stop at 1440 × 900 and 390 × 844, in full and reduced motion (the
web-verify skill, agent-browser, or `npm run capture`). Keep every image under
2000 px on both edges. Compare with `design.md`, fix what is off, and reference
the screenshots in the PR.

## Parallel work

- Tasks 9–16 run in parallel and own disjoint paths. During that pool only
  Task 16 edits `src/main.ts`, `src/ui/hud.ts` and `src/styles/hud.css`.
- A merge conflict in a path you do not own: report `blocked`.

## Reports

- First report: five lines (Ask, State, Items with acceptance, Not doing,
  Risks), then keep working.
- `blocked` for an external cause, `question` for a decision only the lead can
  make, `done` with the PR number and your evidence.
- Never put tokens, secrets or local absolute paths in code, PRs or reports.
