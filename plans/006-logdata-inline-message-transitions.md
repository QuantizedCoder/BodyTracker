# 006 — Animate inline validation/warning messages on the log-data date field

- **Status**: TODO
- **Commit**: no-git-repo (repository has no `.git` — stamp not available; re-verify line numbers against working tree before executing)
- **Severity**: LOW
- **Category**: Missed opportunities (Purpose: Preventing a jarring change)
- **Estimated scope**: 1 file, ~20 lines changed

## Problem

`frontend/src/pages/LogDataPage.tsx:315-324` renders the session-date field along with two conditional inline messages that pop in/out with no transition — a validation error and a duplicate-date warning:

```tsx
// frontend/src/pages/LogDataPage.tsx:315-324 — current
<div>
  <Label htmlFor="session-date">{t.sessionDate}</Label>
  <Input id="session-date" type="date" className="mt-1.5 bg-card" {...form.register('date')} />
  {form.formState.errors.date && (
    <p className="mt-1 text-[10.5px] font-semibold text-tone-bad-text">{t.requiredDate}</p>
  )}
  {overwriteWarning && (
    <p className="mt-1 text-[10.5px] font-semibold text-tone-warn-text">{t.duplicateDateWarning}</p>
  )}
</div>
```

Both messages appear/disappear instantly as the user types a date or submits the form — a teleporting state change (AUDIT.md §8) directly beneath the field the user is actively looking at, which makes the pop especially noticeable. `overwriteWarning` is computed at `LogDataPage.tsx:278-279`:

```tsx
// frontend/src/pages/LogDataPage.tsx:278-279 — current, unchanged by this plan
const overwriteWarning =
  editingDate === null && sessions.some((s) => s.date === dateValue);
```

This page already has an established, working pattern for exactly this shape of problem — `FormSection.tsx` animates height+opacity for content that can appear/disappear — this plan applies that same recipe to these two single-line messages instead of leaving them as a bare conditional render.

## Target

```tsx
// frontend/src/pages/LogDataPage.tsx:315-324 — target
<div>
  <Label htmlFor="session-date">{t.sessionDate}</Label>
  <Input id="session-date" type="date" className="mt-1.5 bg-card" {...form.register('date')} />
  <AnimatePresence initial={false}>
    {form.formState.errors.date && (
      <motion.p
        key="date-error"
        initial={{ height: 0, opacity: 0 }}
        animate={{ height: 'auto', opacity: 1 }}
        exit={{ height: 0, opacity: 0 }}
        transition={{ duration: 0.18, ease: 'easeOut' }}
        className="overflow-hidden text-[10.5px] font-semibold text-tone-bad-text"
      >
        <span className="mt-1 block">{t.requiredDate}</span>
      </motion.p>
    )}
  </AnimatePresence>
  <AnimatePresence initial={false}>
    {overwriteWarning && (
      <motion.p
        key="date-overwrite-warning"
        initial={{ height: 0, opacity: 0 }}
        animate={{ height: 'auto', opacity: 1 }}
        exit={{ height: 0, opacity: 0 }}
        transition={{ duration: 0.18, ease: 'easeOut' }}
        className="overflow-hidden text-[10.5px] font-semibold text-tone-warn-text"
      >
        <span className="mt-1 block">{t.duplicateDateWarning}</span>
      </motion.p>
    )}
  </AnimatePresence>
</div>
```

`duration: 0.18, ease: 'easeOut'` is copied verbatim from this exact codebase's own accordion pattern (see exemplar below) — not a new value. `initial={false}` prevents an unwanted animation on first mount in the case where `overwriteWarning` is already true on page load (e.g. reopening the form on today's date when a session for today already exists). The inner `<span className="mt-1 block">` carries the `mt-1` spacing that used to live on the `<p>` itself, since the `<p>`'s own margin would fight with the height animation on a still-animating element (margins don't participate cleanly in a height:0→auto transition, but the nested block's margin is measured as part of `height: auto` correctly).

## Repo conventions to follow

- Exemplar to imitate exactly: `frontend/src/components/logdata/FormSection.tsx:33-45`:
  ```tsx
  <AnimatePresence initial={false}>
    {open && (
      <motion.div
        initial={{ height: 0, opacity: 0 }}
        animate={{ height: 'auto', opacity: 1 }}
        exit={{ height: 0, opacity: 0 }}
        transition={{ duration: 0.18, ease: 'easeOut' }}
        className="overflow-hidden"
      >
        <div className="px-4 pb-4">{children}</div>
      </motion.div>
    )}
  </AnimatePresence>
  ```
  This plan is the same `height`/`opacity`/`0.18`/`easeOut` recipe, applied to a `<p>` instead of a `<div>`, with its own inner wrapper for the margin (mirroring `FormSection`'s own inner `<div className="px-4 pb-4">` used for the same reason).
- `frontend/src/pages/LogDataPage.tsx` does not currently import `framer-motion` — add it alongside the existing imports at the top of the file.
- Two independent `AnimatePresence` blocks (rather than one shared one) because the error and the warning are logically unrelated and can each independently be present or absent — collapsing them into one keyed block would require synthesizing an artificial combined key and lose the ability for both to show at once.

## Steps

1. In `frontend/src/pages/LogDataPage.tsx`, add to the top of the import block (after line 1's `import { useMemo, useState } from 'react';`):
   ```tsx
   import { AnimatePresence, motion } from 'framer-motion';
   ```
2. Replace the block at lines 315-324 (from `<div>` through its closing `</div>`, containing the `Label`, `Input`, and the two conditional `<p>` elements for `form.formState.errors.date` and `overwriteWarning`) with the target version above. The `Label` and `Input` lines are unchanged; only the two conditional `<p>` blocks are rewritten into the two `AnimatePresence`/`motion.p` blocks shown.

## Boundaries

- Do NOT touch the `PreviewRow` component (lines 414-425) or the preview-row conditionals inside `FormSection` blocks (lines 334-336, 349-357) — those are a different, larger UI pattern; if a future plan wants to address them, it should be written separately.
- Do NOT change how `overwriteWarning` or `form.formState.errors.date` are computed — animation only, no logic changes.
- Do NOT change the `t.requiredDate` / `t.duplicateDateWarning` text or the color classes (`text-tone-bad-text` / `text-tone-warn-text`) beyond moving them onto the new `motion.p` elements as shown.
- If lines 315-324 no longer match the current-code excerpt above (structure has drifted, e.g. more conditional messages were added), STOP and report rather than guessing which messages to wrap.

## Verification

- **Mechanical**: `cd frontend && npm run build` — expect no new TypeScript/build errors.
- **Feel check**: on the Log Data page, leave the date field, and separately, pick a date that already has a session (with "new entry" mode, not editing), and confirm:
  - The "required date" error grows in smoothly (height+opacity) beneath the input rather than snapping into place, and shrinks away the same way when the date becomes valid again.
  - The duplicate-date warning behaves identically and can coexist visually with the error if both somehow trigger at once (they're independent `AnimatePresence` instances, so this must not crash or visually collide).
  - Reloading the page with `overwriteWarning` already true (pick a date that already has an entry, then refresh) shows the warning already visible with no animation on load, because of `initial={false}`.
  - Rapidly toggling the date in and out of a duplicate value doesn't cause the warning to flicker, stack, or restart oddly — Framer Motion's `AnimatePresence` exit/enter should retarget smoothly.
  - In DevTools Animations panel, set playback to 10% and confirm the height animation eases out and doesn't visibly clip text mid-transition.
- **Done when**: both inline messages under the session-date field animate in/out via height+opacity instead of popping, using the exact timing already established by `FormSection.tsx`, with no change to when the messages appear or what they say.
