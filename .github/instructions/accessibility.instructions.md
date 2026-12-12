---
description:
  Accessibility guidance for this project's Next.js pages, React components, and browser userscript.
applyTo: "app/**,extension/**"
---

# Accessibility Guidelines

Build browser UI that works with keyboards, assistive technology, zoom, and reduced motion.

## Keyboard and semantics

- Every action available by pointer must also be available by keyboard.
- Prefer native buttons, links, inputs, selects, and dialogs over custom interactive elements.
- Use headings in a logical order and landmarks such as `nav`, `main`, and `aside` for page
  structure.
- Do not use a clickable `div` or `span` where a native control fits.
- Keep keyboard focus visible. Do not remove outlines without providing an equally visible
  replacement.

## Forms and status

- Give every form field a persistent, programmatically associated label. Do not rely on placeholder
  text as the only label.
- Associate help and validation text with the relevant field. Preserve entered values when
  validation fails where possible.
- Announce asynchronous results and errors through an appropriate live region, such as
  `role="status"` for routine updates and `role="alert"` for urgent errors.
- Do not move focus unnecessarily when content updates.

## ARIA and visual presentation

- Prefer native HTML semantics; add ARIA only when native semantics are insufficient.
- Give icon-only controls an accessible name. Mark purely decorative icons as hidden from assistive
  technology.
- Expose toggle and popup state with appropriate attributes such as `aria-pressed` and
  `aria-expanded`.
- Never communicate status, selection, or errors by color alone. Maintain readable contrast.
- Respect `prefers-reduced-motion` for transitions and animation.
