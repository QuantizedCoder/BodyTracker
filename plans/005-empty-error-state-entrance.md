# 005 — Fade in empty and error states instead of popping instantly

- **Status**: TODO
- **Commit**: no-git-repo (repository has no `.git` — stamp not available; re-verify line numbers against working tree before executing)
- **Severity**: LOW
- **Category**: Missed opportunities (Purpose: Preventing a jarring change)
- **Estimated scope**: 2 files, ~4 lines changed each

## Problem

`frontend/src/components/ui/empty-state.tsx` and `frontend/src/components/ui/error-state.tsx` are shared components rendered in place of real content once a query resolves to empty or errored (used by `DetailPage.tsx`, `HistoryPage.tsx:84,86,100`, `LogDataPage.tsx:227`, and others). Both render with no entrance treatment at all:

```tsx
// frontend/src/components/ui/empty-state.tsx:15-27 — current
return (
  <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-input-border px-6 py-14 text-center">
    <div className="flex size-12 items-center justify-center rounded-2xl bg-primary-soft">
      <Icon className="size-6 text-primary" aria-hidden />
    </div>
    <div>
      <div className="text-sm font-bold text-foreground">{title}</div>
      <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-muted-foreground">{body}</p>
    </div>
    {action}
  </div>
);
```

```tsx
// frontend/src/components/ui/error-state.tsx:7-21 — current
return (
  <div
    role="alert"
    className="flex flex-col items-center gap-3 rounded-2xl border border-tone-bad/25 bg-tone-bad-bg/40 px-6 py-10 text-center"
  >
    <AlertTriangle className="size-6 text-tone-bad" aria-hidden />
    <p className="text-sm font-semibold text-tone-bad-text">{t.loadError}</p>
    {onRetry && (
      <Button variant="outline" size="sm" onClick={onRetry}>
        <RotateCw aria-hidden />
        {t.retry}
      </Button>
    )}
  </div>
);
```

Both swap in the instant a query settles, which is the AUDIT.md §8 "state that teleports" case, occurring at occasional frequency (once per page visit when there's genuinely nothing to show, or on network failure) — squarely in the "standard animation" eligibility tier.

## Target

CSS-only entrance using the `@starting-style` mechanism, exposed in Tailwind v4 via the `starting:` variant — no JavaScript, no Framer Motion needed for either component:

```tsx
// frontend/src/components/ui/empty-state.tsx:16 — target (className only)
className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-input-border px-6 py-14 text-center transition-[opacity,transform] duration-200 ease-out starting:opacity-0 starting:translate-y-1 motion-reduce:starting:translate-y-0"
```

```tsx
// frontend/src/components/ui/error-state.tsx:8-11 — target (className only)
className="flex flex-col items-center gap-3 rounded-2xl border border-tone-bad/25 bg-tone-bad-bg/40 px-6 py-10 text-center transition-[opacity,transform] duration-200 ease-out starting:opacity-0 starting:translate-y-1 motion-reduce:starting:translate-y-0"
```

200ms sits inside the general UI budget (AUDIT.md §2). `translate-y-1` (a small nudge, ~0.25rem) plus opacity is a "preventing a jarring change" fade, not a scale — no popover/trigger to anchor to, both components already center themselves via flex layout so no `transform-origin` concern applies. `motion-reduce:starting:translate-y-0` cancels the vertical nudge under reduced motion while the opacity fade (which aids comprehension, not just decoration) still runs, per AUDIT.md §6.

## Repo conventions to follow

- The project already uses Tailwind's `motion-reduce:`/`motion-safe:` variants as its reduced-motion mechanism (established in plan 001) — reuse the same variant here rather than a custom `@media (prefers-reduced-motion)` block.
- `@starting-style` requires no import or dependency — it's native CSS, exposed as the `starting:` Tailwind v4 variant. Verify the installed Tailwind version in `frontend/package.json` is v4 (already confirmed during recon) before relying on this variant; if the executor finds Tailwind v3 installed instead, STOP and report, since `starting:` is Tailwind v4-only and the fallback would require a `data-mounted` + `useEffect` pattern instead (AUDIT.md §4).
- This is deliberately the one plan in this batch that does NOT use Framer Motion — these are static, non-interactive components with a single mount-time transition, and CSS is the right tool for predetermined motion with no gesture/dynamic input (AUDIT.md §5).

## Steps

1. In `frontend/src/components/ui/empty-state.tsx`, update the root `<div>`'s `className` (currently on line 16) to the target string above — append `transition-[opacity,transform] duration-200 ease-out starting:opacity-0 starting:translate-y-1 motion-reduce:starting:translate-y-0` to the existing classes; do not remove any existing class.
2. In `frontend/src/components/ui/error-state.tsx`, update the root `<div>`'s `className` (currently spanning lines 8-11) to the target string above, same append-only approach.

## Boundaries

- Do NOT add Framer Motion or any JS-based animation to these two components — CSS-only per the reasoning above.
- Do NOT change the icon, title, body, or button markup/structure in either file — className changes only, on the root element only.
- Do NOT touch the call sites (`DetailPage.tsx`, `HistoryPage.tsx`, `LogDataPage.tsx`, etc.) — no props change, this is entirely internal to the two shared components.
- If Tailwind is not v4 in `frontend/package.json` by the time this runs, STOP and report instead of applying a variant that won't work.

## Verification

- **Mechanical**: `cd frontend && npm run build` — expect no new build errors, and confirm the `starting:` variant actually appears in the generated CSS output (check the build's CSS output or run the dev server and inspect the element in DevTools — Chrome/Edge support `@starting-style` natively; if using Firefox for verification, note it may not support `@starting-style` yet and the element will simply appear without animating, which is an acceptable graceful degradation, not a bug).
- **Feel check**: trigger an empty state (e.g. view History for a subject with fewer than 2 logged sessions) and an error state (e.g. temporarily kill the backend/API and reload a page that fetches data), and confirm:
  - Each state fades and nudges up into place over ~200ms rather than appearing instantly.
  - The retry button inside `ErrorState` is fully interactive immediately — the entrance transition never blocks or delays click handling.
  - Toggle `prefers-reduced-motion: reduce` in DevTools' Rendering panel and confirm the fade-in still happens but the vertical nudge is gone.
- **Done when**: both `EmptyState` and `ErrorState` visibly settle into place on mount instead of popping in instantly, in supporting browsers, with no behavior change to their content or interactivity.
