---
description:
  Reason about this project's web UI using design values, principles, and the existing Tailwind
  language.
applyTo: "app/**/*.{ts,tsx,css}"
---

# Design Philosophy

When changing a visual surface, describe the experience and the principle first. Reach for a
Tailwind utility or shared style only after deciding what the interface needs.

This instruction file is the canonical source for this project's UI design philosophy.

- **Calm:** quiet at rest, clear, and comfortable to scan.
- **Focused:** one thing leads; supporting content does not compete.
- **Consistent:** equivalent controls and surfaces behave and look alike.
- **Delightful:** motion and polish guide, confirm, or orient; they do not decorate for their own
  sake.

These values involve trade-offs: density can reduce calm, emphasis can reduce equal prominence,
consistency can hide a genuine special case, and delight can become distraction. Name the trade-off
when an implementation intentionally favors one value over another.

Use these questions:

1. Is any visual element demanding attention when nothing is happening?
2. Does the layout have enough space to separate related and unrelated content?
3. Can the purpose of each control be understood without guessing?
4. Is the most important content visually prominent?
5. Do related surfaces use consistent spacing, color, and shape?
6. Does every animation or visual flourish help the user?
7. Does the interface remain understandable with keyboard navigation, zoom, and reduced motion?

Use the visual language already present in `app/globals.css`: Tailwind utilities, shared component
styles, slate neutrals, indigo actions, and semantic success/error colors. Do not introduce VS Code
theme variables, workbench concepts, or icon-font conventions into the web application.

## Panels and action hierarchy

- Organize optional or secondary business features in a collapsible panel using the native
  `<details>/<summary>` pattern and `PersistentDisclosure` when the open state should survive
  navigation or refresh.
- Keep essential, immediately actionable content open by default. Collapse secondary or detailed
  content when it does not need to compete with the main task.
- Give every panel a persistent heading and a clear action or purpose.
- Put an icon on the left of every action button. Use the icon from `app/fa-icons.ts`; do not mix
  icon sources or add decorative icons.
- Put at most one primary/high-emphasis action inside each panel. The remaining actions use
  `.button-secondary`, and destructive actions use `.button-danger`.
- Do not present a destructive action as the panel's primary action. Separate destructive actions
  from the primary workflow and require confirmation when the action cannot be undone.
- In each panel, make the primary action clear by both label and hierarchy; do not rely on color
  alone.

## Long-running actions

- Use `SubmitButton` for form submissions that can remain pending.
- Replace the normal left icon with `faSpinner`, keep the same button position and dimensions, and
  show pending text while the task runs.
- Disable the triggering control and mark the in-progress state with `aria-busy="true"` when the
  control exposes or owns the operation.
- For non-form operations, preserve the same left-spinner pattern and disable repeated activation.
- Announce completion and meaningful failures through `role="status"` or `role="alert"` as
  appropriate. Never leave a spinner or “pending” label as the only completion feedback.
- Honor `prefers-reduced-motion`; the loading state must remain clear without relying on spinning
  motion.

Describe feedback in terms of the experience and its cause: “the secondary actions compete with the
main form” is more useful than “make them smaller.” When reviewing visual work, keep each
observation focused on one surface and suggest a concrete treatment.
