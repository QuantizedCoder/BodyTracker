# Animation improvement plans

Generated from the `find-animation-opportunities` sweep of `frontend/src/` (2026-07-22). Each plan is self-contained — an executor with zero conversation context can run `improve-animations execute NNN-slug.md` against any single one independently, but the recommended order below front-loads the shared design-token work so later plans can reference it.

| # | Title | Severity | Status | Depends on |
| --- | --- | --- | --- | --- |
| [001](001-button-press-feedback.md) | Add press feedback to all button variants | HIGH | TODO | — |
| [002](002-goal-reached-delight.md) | Add a delight moment when a goal is reached | LOW | TODO | — |
| [003](003-popover-exit-animation.md) | Give popovers a symmetric exit animation and trigger-anchored origin | MEDIUM | TODO | — |
| [004](004-history-chart-category-crossfade.md) | Crossfade the trend-chart grid on category switch | MEDIUM | TODO | — |
| [005](005-empty-error-state-entrance.md) | Fade in empty and error states instead of popping instantly | LOW | TODO | — |
| [006](006-logdata-inline-message-transitions.md) | Animate inline validation/warning messages on the log-data date field | LOW | TODO | — |

## Recommended execution order

1. **001** first — it introduces the app's first `--ease-out` design token in `globals.css`. It's also the highest-leverage single fix (one shared base class, every button in the app).
2. **003**, **005**, **006** — independent, no shared files, can run in any order or in parallel. 005 explicitly does *not* depend on 001's token (Tailwind's default `ease-out` still resolves if 001 hasn't landed; it just won't be as strong a curve until it does).
2. **004** before or after 002/003/005/006 — touches only `HistoryPage.tsx`, no overlap with any other plan.
3. **002** last is fine — touches only `GoalsCard.tsx`, fully independent, but it's the most opinionated/delight-driven change so it's reasonable to sequence it after the more mechanical fixes if reviewing incrementally.

No plan depends on another's code changes to function correctly; the token dependency noted for 001 → (005) is soft (a quality improvement, not a hard requirement).

## Notes

- This repo has no `.git` directory, so no commit hash could be stamped into the plans — each plan says so explicitly and asks the executor to re-verify cited line numbers against the current working tree before applying edits, since drift can't be checked against history.
- All six plans use `frontend/src/styles/globals.css`'s existing token pattern (`:root` raw value → `@theme inline` alias) and the project's existing motion libraries (Framer Motion for JS-driven state changes, native `@starting-style`/`starting:` for the one CSS-only case) — no new dependencies are introduced anywhere in this batch.
- Two candidates from the original opportunity sweep were deliberately rejected and have no plan here: `CategoryTabBar.tsx` tab-pill animation (core navigation, tens of times/day — animating it would slow down frequent use) and `SessionTimeline.tsx` drag-scrub animation (functional data the user is actively reading while dragging).
