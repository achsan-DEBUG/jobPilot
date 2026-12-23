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

Describe feedback in terms of the experience and its cause: “the secondary actions compete with the
main form” is more useful than “make them smaller.” When reviewing visual work, keep each
observation focused on one surface and suggest a concrete treatment.
