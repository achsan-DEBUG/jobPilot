---
name: ux-css-layout
description:
  Use when building responsive layouts, styling components, or fixing overflow in this project's
  Next.js UI.
---

# CSS and Layout

This project uses Tailwind CSS 4. Prefer its utilities and the shared styles in `app/globals.css`.
Keep layout responsive and text readable at narrow widths.

## File and style organization

- Keep shared base styles and reusable component styles in `app/globals.css`.
- Use Tailwind utilities in components for local layout and presentation.
- Add a shared CSS rule only when it is reused or makes a component substantially clearer.
- Keep semantic class names for genuinely shared concepts, such as the existing `.card`, `.ok`, and
  `.err`.
- Do not introduce a CSS-in-JS library or another styling system for isolated components.

## Responsive layout

- Design mobile-first, then add responsive Tailwind variants for wider layouts.
- Use CSS Grid or Flexbox for two-dimensional or one-dimensional layout as appropriate.
- Allow grid tracks and grid or flex children containing text to shrink where required.
- Avoid fixed widths for content that can vary with viewport size or localization.
- Keep primary actions visible and usable at narrow viewport widths.
- Check responsive layouts in a browser using representative long text and synthetic data.

## Text overflow

Use an ellipsis only when truncation is intentional and the full text remains available when needed.
The standard single-line pattern is:

```css
.label {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
```

In Tailwind, use the equivalent `truncate` utility. For a flex or grid child, add `min-w-0` so it
can shrink. Do not truncate important content without a way to inspect the full value.

## Interaction and visual states

- Use semantic elements and native controls; style them with the existing Tailwind patterns.
- Keep visible focus indicators for keyboard users. Prefer `focus-visible` styles.
- Keep disabled, loading, success, and error states explicit in both behavior and presentation.
- Respect `prefers-reduced-motion` and avoid transitions that delay or obscure an action.
- Never rely on color alone to communicate meaning.

For visual consistency, follow the
[design-token instructions](../../instructions/design-tokens.instructions.md) and
[design philosophy](../design-philosophy/SKILL.md).
