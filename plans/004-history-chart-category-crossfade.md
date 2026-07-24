# 004 — Crossfade the trend-chart grid on category switch

- **Status**: TODO
- **Commit**: no-git-repo (repository has no `.git` — stamp not available; re-verify line numbers against working tree before executing)
- **Severity**: MEDIUM
- **Category**: Missed opportunities (Purpose: Preventing a jarring change)
- **Estimated scope**: 1 file, ~10 lines changed

## Problem

`frontend/src/pages/HistoryPage.tsx:99-115` renders the grid of `TrendChart` cards for whichever category is active. When the user clicks a different category in `CategoryTabBar` (`activeCategory`/`categoryKey` changes), the entire grid is replaced in the same React position with no transition — the charts simply teleport to new content:

```tsx
// frontend/src/pages/HistoryPage.tsx:99-115 — current
{charts.length === 0 ? (
  <EmptyState icon={Inbox} title={t.notAvailable} body={t.metricNoHistory} />
) : (
  <div className="grid gap-4 lg:grid-cols-2">
    {charts.map((chart) => (
      <TrendChart
        key={`${activeCategory.key}-${chart.key}`}
        label={metricLabel(chart.key, lang)}
        unit={metricUnit(chart.key)}
        decimals={decimalsFor(chart.key)}
        points={chart.points}
        delta={chart.delta}
        goal={goalByKey.get(goalKeyFor(activeCategory, chart.key)) ?? null}
      />
    ))}
  </div>
)}
```

Each individual `TrendChart`'s line does animate in via Recharts (`animationDuration={500}` — already correct, out of scope), but the outer swap of "which cards exist at all" has no bridge, which is exactly the AUDIT.md §8 "state changes that teleport" case. This page's own layout (`AppShell.tsx`) already solves the identical problem one level up for full tab switches — this grid needs the same treatment for its internal category switch.

## Target

```tsx
// frontend/src/pages/HistoryPage.tsx:99-115 — target
{charts.length === 0 ? (
  <EmptyState icon={Inbox} title={t.notAvailable} body={t.metricNoHistory} />
) : (
  <AnimatePresence mode="wait" initial={false}>
    <motion.div
      key={activeCategory.key}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.16, ease: 'easeOut' }}
      className="grid gap-4 lg:grid-cols-2"
    >
      {charts.map((chart) => (
        <TrendChart
          key={`${activeCategory.key}-${chart.key}`}
          label={metricLabel(chart.key, lang)}
          unit={metricUnit(chart.key)}
          decimals={decimalsFor(chart.key)}
          points={chart.points}
          delta={chart.delta}
          goal={goalByKey.get(goalKeyFor(activeCategory, chart.key)) ?? null}
        />
      ))}
    </motion.div>
  </AnimatePresence>
)}
```

Values (`duration: 0.16, ease: 'easeOut'`, `opacity`/`y: 8`→`0`/`-6`) are copied verbatim from the app's own existing tab-crossfade at `AppShell.tsx:143-154` — same interaction class (switching which content set is visible), same timing, for cohesion (AUDIT.md §7).

## Repo conventions to follow

- Exemplar to imitate exactly: `frontend/src/layouts/AppShell.tsx:143-154`:
  ```tsx
  <AnimatePresence mode="wait" initial={false}>
    <motion.div
      key={tab}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.16, ease: 'easeOut' }}
      className="mx-auto w-full max-w-5xl px-4 pb-8 pt-1 lg:px-8"
    >
      {children}
    </motion.div>
  </AnimatePresence>
  ```
  This plan reuses the same `key`-per-selection / `mode="wait"` / `initial={false}` pattern, just keyed by `activeCategory.key` instead of `tab`.
- `frontend/src/pages/HistoryPage.tsx` does not currently import `framer-motion` — add the import alongside the existing `react`/`lucide-react` imports at the top of the file (after line 1).

## Steps

1. In `frontend/src/pages/HistoryPage.tsx`, add to the top of the import block (after line 1 `import { useMemo, useState } from 'react';`):
   ```tsx
   import { AnimatePresence, motion } from 'framer-motion';
   ```
2. Replace the `<div className="grid gap-4 lg:grid-cols-2">...</div>` block at lines 102-114 with the `AnimatePresence`/`motion.div` version shown in Target above — the `.map(...)` body and `TrendChart` props are unchanged, only the wrapping element changes from a plain `div` to `motion.div` with the `key={activeCategory.key}` and animation props added, wrapped in `AnimatePresence mode="wait" initial={false}`.

## Boundaries

- Do NOT change the `charts.length === 0` branch (the `EmptyState` at line 100) — that's covered by plan 005, not this one.
- Do NOT touch `TrendChart.tsx` or its internal Recharts `animationDuration` — already correct.
- Do NOT change `CategoryTabBar.tsx` — tab-pill press feedback was explicitly rejected in the animation-opportunities audit (core navigation, tens of times/day).
- If lines 99-115 of `HistoryPage.tsx` no longer match the current-code excerpt above (structure has drifted), STOP and report rather than improvising a different wrapping point.

## Verification

- **Mechanical**: `cd frontend && npm run build` — expect no new TypeScript/build errors.
- **Feel check**: open History, switch between category tabs (e.g. "Composición" → "Circunferencias") repeatedly, and confirm:
  - The chart grid briefly fades/slides out and the new grid fades/slides in, instead of an instant swap.
  - Rapidly clicking through multiple categories in quick succession never shows two grids overlapping or gets stuck mid-fade (`mode="wait"` should serialize the transitions).
  - The very first render of the page (before any tab click) shows no fade-in — `initial={false}` should suppress it, matching `AppShell`'s own behavior.
  - In DevTools Animations panel, set playback to 10% and confirm the same `ease-out` feel as the outer tab-switch animation in `AppShell.tsx` — they should feel like siblings, not different systems.
- **Done when**: switching categories on the History page always crossfades the chart grid using the exact timing/easing already established for tab switches elsewhere in the app, with no flash of empty content or overlap.
