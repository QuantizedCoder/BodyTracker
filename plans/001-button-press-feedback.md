# 001 — Add press feedback to all button variants

- **Status**: TODO
- **Commit**: no-git-repo (repository has no `.git` — stamp not available; re-verify line numbers against working tree before executing)
- **Severity**: HIGH
- **Category**: Physicality & origin / Purpose & frequency
- **Estimated scope**: 2 files (1 component, 1 stylesheet), ~6 lines changed

## Problem

`frontend/src/components/ui/button.tsx:7-23` defines the shared `buttonVariants` used by every button in the app. Only the `primary` and `destructive` variants get any press feedback (`active:brightness-95`, lines 13 and 20). The `secondary`, `outline`, `ghost`, and `destructive-outline` variants — used constantly across dialogs, forms, cards, and nav — have **no `active:` state at all**:

```tsx
// frontend/src/components/ui/button.tsx:7-23 — current
const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl font-semibold transition-colors cursor-pointer select-none disabled:pointer-events-none disabled:opacity-55 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        primary:
          'bg-gradient-to-br from-[var(--accent-gradient-from)] to-[var(--accent-gradient-to)] text-white shadow-sm hover:brightness-105 active:brightness-95',
        secondary:
          'bg-input text-body hover:bg-track border border-transparent',
        outline:
          'border border-input-border bg-card text-body hover:bg-input',
        ghost: 'text-muted-foreground hover:bg-input hover:text-body',
        destructive:
          'bg-destructive text-destructive-foreground hover:brightness-105 active:brightness-95',
        'destructive-outline':
          'border border-destructive/45 text-tone-bad-text bg-tone-bad-bg/40 hover:bg-tone-bad-bg',
      },
      size: { /* … unchanged … */ },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);
```

Clicking any of these buttons gives no tactile confirmation that the press registered. This is a Feedback-purpose gap (AUDIT.md §1) hit tens of times per day across the whole app — the highest-leverage fix in the codebase because one shared base class touches every button variant at once.

There are also no `--ease-*` duration/easing design tokens anywhere in the codebase (`frontend/src/styles/globals.css` has zero `--ease-*`/`--duration-*` custom properties) — every timing value in the app is a hand-typed magic number. This plan introduces the first easing token so this and future plans can share it.

## Target

Add a strong `ease-out` token to the theme (overriding Tailwind's default `ease-out`, which is too weak per AUDIT.md §2), then apply subtle scale-based press feedback to the shared button base class so every variant gets it uniformly:

```css
/* frontend/src/styles/globals.css — target, add inside :root (after line 60, before the closing `}`) */
--ease-out: cubic-bezier(0.23, 1, 0.32, 1); /* strong ease-out for UI, per AUDIT.md */
```

```css
/* frontend/src/styles/globals.css — target, add inside @theme inline (anywhere in that block) */
--ease-out: var(--ease-out);
```

```tsx
// frontend/src/components/ui/button.tsx:8 — target
const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl font-semibold transition-[color,background-color,border-color,transform] duration-150 ease-out cursor-pointer select-none disabled:pointer-events-none disabled:opacity-55 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background [&_svg]:shrink-0 active:scale-[0.97] motion-reduce:active:scale-100',
  {
    // variants unchanged — primary/destructive keep their active:brightness-95,
    // it now composes with the new active:scale-[0.97] from the base class
    ...
  },
);
```

Duration is 150ms — inside the 100–160ms press-feedback budget (AUDIT.md §2). Scale is 0.97 — inside the 0.95–0.98 subtle range (AUDIT.md §3). `motion-reduce:active:scale-100` cancels the movement under reduced motion while the (unrelated) color transition still runs, satisfying AUDIT.md §6 ("fewer and gentler, not zero").

## Repo conventions to follow

- Design tokens live in `frontend/src/styles/globals.css` inside `:root` (light) / `.dark` (dark overrides) and are re-exposed to Tailwind utilities via the `@theme inline` block starting at line 113 — see the existing `--color-primary` → `--color-primary: var(--primary);` pattern at `globals.css:127`. Follow that same two-step pattern for `--ease-out` (raw value in `:root`, alias in `@theme inline`). `--ease-out` does not need a `.dark` override — easing is not a color, one value covers both themes.
- Tailwind v4 ties the `ease-out` utility class directly to the theme's `--ease-out` variable, so once the token is set, `ease-out` used anywhere in the app (including future plans) automatically gets the strong curve — no need to invent a differently-named utility.
- The project uses Tailwind's built-in `motion-reduce:`/`motion-safe:` variants for reduced-motion handling (there is no existing prior art for this in the repo, but it's the standard Tailwind mechanism and requires no custom CSS media query).
- Exemplar for "shared base class carries the interaction states, per-variant classes only carry color": `button.tsx:12-13` already layers `hover:brightness-105 active:brightness-95` onto the variant string; this plan does the equivalent one level up, in the class shared by all variants.

## Steps

1. In `frontend/src/styles/globals.css`, inside `:root` (add as the last property before the closing brace, i.e. after line 60 `--shadow-pop: ...;`), add:
   ```css
   --ease-out: cubic-bezier(0.23, 1, 0.32, 1);
   ```
2. In the same file, inside the `@theme inline` block (starts at line 113), add a line aliasing it, e.g. near the other simple aliases:
   ```css
   --ease-out: var(--ease-out);
   ```
3. In `frontend/src/components/ui/button.tsx:8`, change the base class string from:
   ```
   'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl font-semibold transition-colors cursor-pointer select-none disabled:pointer-events-none disabled:opacity-55 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background [&_svg]:shrink-0'
   ```
   to:
   ```
   'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl font-semibold transition-[color,background-color,border-color,transform] duration-150 ease-out cursor-pointer select-none disabled:pointer-events-none disabled:opacity-55 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background [&_svg]:shrink-0 active:scale-[0.97] motion-reduce:active:scale-100'
   ```
   Do not touch the `variants.variant` or `variants.size` objects — they stay exactly as they are (lines 10-32 unchanged).

## Boundaries

- Do NOT touch `variants.variant` or `variants.size` definitions in `button.tsx` — this is a base-class-only change.
- Do NOT add `active:scale` to any component outside `button.tsx` (e.g. `CategoryTabBar.tsx` tab pills are explicitly out of scope — see the audit's rejected-candidates list: they're core navigation hit tens of times/day and should stay as-is).
- Do NOT add new dependencies.
- Do NOT rename or remove the `--ease-out` custom property if one already exists under a different name by the time this runs — if `globals.css` already defines any `--ease-*` token, STOP and report instead of creating a duplicate/conflicting one.
- If `button.tsx`'s base class string has changed since this plan was written (drift), STOP and report rather than guessing where to splice the new utilities in.

## Verification

- **Mechanical**: `cd frontend && npm run build` (or `npx tsc --noEmit` if a faster typecheck-only script exists) — expect no new TypeScript or build errors.
- **Feel check**: run the frontend dev server, open any page with buttons (e.g. the dashboard's "Add goal" secondary button, or a dialog's "Cancel" secondary button), and confirm:
  - Pressing and holding the mouse down on a `secondary`, `outline`, `ghost`, or `destructive-outline` button visibly shrinks it slightly; releasing snaps it back.
  - The shrink is subtle — not a jarring jump. It should feel like a squeeze, not a glitch.
  - In DevTools, set Animations panel playback to 10% and confirm the scale change eases out (fast start, slow settle) rather than linear or slow-start.
  - Toggle `prefers-reduced-motion: reduce` in the Rendering panel, click a button, and confirm it no longer shrinks but the hover/background color transition still runs.
  - Confirm `primary` and `destructive` buttons still darken on press (`active:brightness-95`) in addition to the new subtle scale — both effects should compose without visual conflict.
- **Done when**: every button variant in the app shows a consistent, subtle press-scale on `:active`, the new `--ease-out` token exists in exactly one place (`globals.css`) and is referenced (not re-typed) anywhere else that needs it, and reduced-motion users still get color feedback without movement.
