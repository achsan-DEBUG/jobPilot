---
description:
  Use the existing Tailwind CSS palette and shared styles consistently in this project's UI.
applyTo: "app/**/*.css,app/**/*.tsx"
---

# Design Tokens and Styling

This project uses Tailwind CSS 4 utilities and shared styles in `app/globals.css`. Prefer the
existing visual language over introducing a separate token system.

- Reuse the established slate neutrals, indigo actions, and semantic success/error colors where
  appropriate.
- Use existing shared classes such as `.card`, `.ok`, and `.err` when they fit the component.
- Style actions by role rather than with blanket button rules; share status presentation across
  screens.
- Prefer standard Tailwind spacing, typography, radius, and responsive utilities over arbitrary
  values. Use arbitrary values only for structural needs that the standard utilities do not express.
- Keep responsive behavior mobile-first and use the project's existing breakpoints and layout
  patterns.
- Keep colors and states readable in all supported contexts. Do not communicate status by color
  alone; retain text or an icon with an accessible name.
- Add shared styles to `app/globals.css` only when multiple components need them. Keep one-off
  presentation local to its component.
- Use focus-visible styles for keyboard interaction and honor `prefers-reduced-motion`.

For design decisions, use the reasoning in the
[design philosophy skill](../skills/design-philosophy/SKILL.md); for responsive layout and text
overflow, see the [CSS layout skill](../skills/ux-css-layout/SKILL.md).
