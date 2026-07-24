# 003 — Give popovers a symmetric exit animation and trigger-anchored origin

- **Status**: TODO
- **Commit**: no-git-repo (repository has no `.git` — stamp not available; re-verify line numbers against working tree before executing)
- **Severity**: MEDIUM
- **Category**: Interruptibility / Physicality & origin
- **Estimated scope**: 1 file, ~3 lines changed

## Problem

`frontend/src/components/ui/popover.tsx:19-23` defines a fade/zoom entrance for every `PopoverContent` in the app (used by `frontend/src/components/SubjectPicker.tsx` and `frontend/src/components/users/SubjectList.tsx`'s subject-switch dropdown), but defines no exit animation at all:

```tsx
// frontend/src/components/ui/popover.tsx:8-28 — current
export function PopoverContent({
  className,
  align = 'start',
  sideOffset = 6,
  ...props
}: ComponentPropsWithoutRef<typeof PopoverPrimitive.Content>) {
  return (
    <PopoverPrimitive.Portal>
      <PopoverPrimitive.Content
        align={align}
        sideOffset={sideOffset}
        className={cn(
          'z-50 w-64 rounded-2xl border border-border bg-popover p-2 shadow-pop outline-none',
          'data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95',
          className,
        )}
        {...props}
      />
    </PopoverPrimitive.Portal>
  );
}
```

Radix removes the content from the DOM as soon as it closes, so with no `data-[state=closed]` classes the popover simply vanishes — an asymmetric enter/exit that breaks spatial consistency (AUDIT.md §3, §8: "dismissable surfaces that exit a different way than they entered"). It also has no `transform-origin`, so the zoom-in scales from the box's geometric center rather than from the trigger it visually came from (AUDIT.md §3: "popovers/dropdowns/tooltips scale from their trigger, not center").

## Target

```tsx
// frontend/src/components/ui/popover.tsx:19-23 — target
className={cn(
  'z-50 w-64 origin-[var(--radix-popover-content-transform-origin)] rounded-2xl border border-border bg-popover p-2 shadow-pop outline-none',
  'data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95',
  'data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95',
  className,
)}
```

`--radix-popover-content-transform-origin` is a CSS custom property Radix's `Popover.Content` sets automatically at runtime, pointing back at the trigger's edge — this is the standard Radix mechanism for trigger-anchored scaling, not a value to invent.

## Repo conventions to follow

- `frontend/src/components/ui/dialog.tsx:19-24` already has the exact `data-[state=open]:animate-in ... data-[state=closed]:animate-out ...` symmetric pattern this plan is extending to popovers — copy its close-state class names verbatim (`animate-out`, `fade-out-0`, `zoom-out-95`), don't invent new ones. Note dialogs are centered by design and correctly have no `origin-*` class (AUDIT.md §3 — modals are exempt from trigger-anchoring); popovers are not exempt, hence the addition here.
- `tw-animate-css` (imported at `frontend/src/styles/globals.css:2`) is what supplies the `animate-in`/`animate-out`/`fade-*`/`zoom-*` utility classes already used in `dialog.tsx` — no new dependency needed, these classes already exist in the project.

## Steps

1. In `frontend/src/components/ui/popover.tsx`, replace the `className={cn(...)}` block at lines 19-23 with the target version above: add the `origin-[var(--radix-popover-content-transform-origin)]` utility to the first string, and insert a new `'data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95'` string as a new argument to `cn(...)` immediately after the existing `data-[state=open]:...` string.

## Boundaries

- Do NOT touch `dialog.tsx` — it is already correct and exempt from trigger-anchoring.
- Do NOT change `align`, `sideOffset`, or any non-animation prop/behavior of `PopoverContent`.
- Do NOT touch `SubjectPicker.tsx` or `SubjectList.tsx` — they consume `PopoverContent` as-is and need no changes.
- If `popover.tsx` no longer contains the `className={cn(...)}` block shown above (structure changed since this plan was written), STOP and report instead of guessing where to insert the new classes.

## Verification

- **Mechanical**: `cd frontend && npm run build` — expect no new TypeScript/build errors.
- **Feel check**: open the subject-switcher popover (visible when more than one subject exists — `AppShell.tsx:111-116`'s `SubjectPicker`), then:
  - Confirm it still zooms/fades in from roughly where the trigger button is, not from the popover's own center.
  - Close it (click outside, or press Escape) and confirm it now visibly fades/shrinks out symmetrically, instead of disappearing instantly.
  - Open and rapidly re-close it several times — confirm it never gets stuck mid-animation or flickers.
  - In DevTools Animations panel, set playback to 10% on the close animation and confirm it eases out, matching the open animation's feel.
- **Done when**: opening and closing any `PopoverContent` in the app shows a visually symmetric fade/zoom pair anchored at the trigger, with no behavior change to dialogs.
