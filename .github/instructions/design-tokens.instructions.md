---
description:
  Use the existing Tailwind CSS palette and shared styles consistently in this project's UI.
applyTo: "app/**/*.css,app/**/*.tsx"
---

# Design Tokens and Styling

This project uses Tailwind CSS 4 utilities and shared styles in `app/globals.css`. Prefer the
existing visual language over introducing a separate token system.

This instruction file is the canonical source for layout, styling, text overflow, and interaction
state guidance. The `ux-css-layout` skill is an invocation shortcut and must not duplicate or
override it.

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
- Allow grid tracks and flex children containing text to shrink with `min-w-0`.
- Use `truncate` only when truncation is intentional and the full text remains available.
- Design mobile-first with representative narrow-width and long-text checks.
- Keep primary actions visible and usable at narrow widths.
- Keep disabled, loading, success, and error states explicit in behavior and presentation.
