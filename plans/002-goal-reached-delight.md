# 002 — Add a delight moment when a goal is reached

- **Status**: TODO
- **Commit**: no-git-repo (repository has no `.git` — stamp not available; re-verify line numbers against working tree before executing)
- **Severity**: LOW
- **Category**: Missed opportunities (Purpose: Delight)
- **Estimated scope**: 1 file, ~15 lines changed

## Problem

`frontend/src/components/dashboard/GoalsCard.tsx:96-97` computes whether a goal has been reached, and lines 122-147 render the progress bar and label. When `reached` flips from `false` to `true`, the bar color swaps and the label text changes from a target string to `t.goalReached` — but nothing calls attention to the moment:

```tsx
// frontend/src/components/dashboard/GoalsCard.tsx:96-97 — current
const reached =
  progress === 1 || (progress == null && current != null && current === target);
```

```tsx
// frontend/src/components/dashboard/GoalsCard.tsx:122-147 — current
<div
  className="relative h-2.5 overflow-hidden rounded-full bg-track"
  role="progressbar"
  aria-valuemin={0}
  aria-valuemax={100}
  aria-valuenow={progress == null ? undefined : Math.round(progress * 100)}
>
  <div
    className={cn(
      'h-full rounded-full transition-[width] duration-500',
      reached ? 'bg-tone-good' : 'bg-primary',
    )}
    style={{ width: `${(progress ?? 0) * 100}%` }}
  />
</div>
<div className="mt-1 flex justify-between text-[10.5px] font-semibold tabular-nums text-muted-foreground">
  <span>
    {t.goalCurrent}: {fmt(current, decimals)}
    {unit && ` ${unit}`}
  </span>
  <span>
    {reached
      ? t.goalReached
      : `${t.goalTarget}: ${fmt(target, decimals)}${unit ? ` ${unit}` : ''}`}
  </span>
</div>
```

This is exactly the AUDIT.md §8 "missed opportunity" case: a rare, high-emotion, per-goal moment (reaching a body-composition target) rendered with zero delight budget. It's also rare enough per the frequency table (occurs once per goal, not per page view) to justify motion that would be inappropriate on a frequently-seen element.

## Target

Animate only the right-hand label (`t.goalReached` vs. the target string) with a small spring pop when its content changes, and give the bar's color swap a matching-duration transition instead of an instant `bg-*` class swap:

```tsx
// target — bar fill div
<div
  className={cn(
    'h-full rounded-full transition-[width,background-color] duration-500 ease-out',
    reached ? 'bg-tone-good' : 'bg-primary',
  )}
  style={{ width: `${(progress ?? 0) * 100}%` }}
/>
```

```tsx
// target — right-hand label, replacing the plain <span>
<AnimatePresence mode="wait" initial={false}>
  <motion.span
    key={reached ? 'reached' : 'pending'}
    initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.9 }}
    animate={{ opacity: 1, scale: 1 }}
    transition={{ type: 'spring', stiffness: 300, damping: 20 }}
    className="inline-block"
  >
    {reached
      ? t.goalReached
      : `${t.goalTarget}: ${fmt(target, decimals)}${unit ? ` ${unit}` : ''}`}
  </motion.span>
</AnimatePresence>
```

`initial={false}` on `AnimatePresence` means the pop only plays when `reached` actually flips while the card is mounted — not on first load if a goal happens to already be reached when the page opens. Scale stays subtle (0.9 → 1, never `scale(0)` per AUDIT.md §3). The 500ms bar-color duration reuses the pre-existing `duration-500` already established for the width transition on this exact element (a documented convention already in the file — do not shorten it).

## Repo conventions to follow

- Framer Motion is already the project's animation library for exactly this pattern — enter/exit content swaps keyed by state — see `frontend/src/layouts/AppShell.tsx:143-154` (`AnimatePresence mode="wait" initial={false}` keyed by `tab`) and `frontend/src/components/logdata/FormSection.tsx:33-45`.
- The spring config `{ type: 'spring', stiffness: 260, damping: 18 }` is already used in this exact codebase for a marker pop-in at `frontend/src/components/dashboard/SomatotypeCard.tsx:68-77` — this plan uses a very similar config (`stiffness: 300, damping: 20`) for consistency; do not invent a bouncier spring than that exemplar, this is a clinical/dashboard product (AUDIT.md §7 cohesion).
- Use Framer Motion's `useReducedMotion()` hook (AUDIT.md §6) rather than a raw CSS media query, since this is JS-driven motion — same mechanism the codebase should use anywhere Framer Motion springs are conditioned on user preference (no prior example exists in-repo yet; this plan establishes it).

## Steps

1. In `frontend/src/components/dashboard/GoalsCard.tsx`, add to the import block (after line 1's `useMemo, useState` import):
   ```tsx
   import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
   ```
2. Inside the `GoalsCard` function body (after the existing hooks, e.g. after line 44's `const goalsQuery = useGoals(subjectId);`), add:
   ```tsx
   const shouldReduceMotion = useReducedMotion();
   ```
3. Replace the bar-fill `<div>` at lines 129-135 (`className="h-full rounded-full transition-[width] duration-500"`) with the target version above — the only change is `transition-[width]` → `transition-[width,background-color]` and adding `ease-out` (this uses the `--ease-out` token from plan 001; if plan 001 has not been executed yet, use `ease-out` anyway — Tailwind's default `ease-out` utility still works, it will just pick up the stronger curve automatically once plan 001 lands).
4. Replace the second `<span>` at lines 142-146 (the one containing the ternary `{reached ? t.goalReached : ...}`) with the target `AnimatePresence`/`motion.span` block above. Keep the surrounding `<div className="mt-1 flex justify-between ...">` and the first `<span>` (showing `t.goalCurrent`) exactly as they are — only the second `<span>` is replaced.

## Boundaries

- Do NOT animate the first `<span>` (current value) — only the reached/target label on the right.
- Do NOT add confetti, celebratory icons, or sound — this is a clinical dashboard; a small spring pop is the entire delight budget here (AUDIT.md §7 cohesion — don't out-animate the product's personality).
- Do NOT change the `reached` computation logic at lines 96-97.
- Do NOT touch `GoalDialog` (lines 167-289) — out of scope.
- If the target `<span>` at lines 142-146 has different content or structure than shown above by the time this runs, STOP and report instead of guessing where the ternary lives now.

## Verification

- **Mechanical**: `cd frontend && npm run build` — expect no new TypeScript errors (in particular, confirm `useReducedMotion` and `AnimatePresence` are valid named exports from the installed `framer-motion` version in `frontend/package.json`).
- **Feel check**: In the app, as an admin, set a goal with a target very close to the subject's current value, then log a new session that crosses the target. Confirm:
  - The right-hand label pops in with a small scale/opacity spring exactly once, at the moment `reached` becomes true — it does not replay on every re-render.
  - The progress bar's color fade from primary to `tone-good` is smooth, not an instant color snap, and finishes around the same time as the width settles.
  - Reloading the page with an already-reached goal shows the "reached" label with no pop-in animation (because `initial={false}` skips the first mount).
  - Toggle `prefers-reduced-motion: reduce` in DevTools' Rendering panel, re-trigger the reached transition, and confirm the label still fades in (opacity) but no longer scales up from 0.9.
- **Done when**: the reached-state label animates in via a subtle spring exactly on state transitions (not on mount), the bar color transition is smooth, and reduced-motion users get the opacity change without the scale pop.
