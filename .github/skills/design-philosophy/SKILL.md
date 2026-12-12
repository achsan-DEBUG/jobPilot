---
name: design-philosophy
description:
  Use when designing, implementing, reviewing, or giving feedback on this project's web UI.
---

# Design Philosophy

This skill provides shared language for making visual decisions in this project. It helps turn “this
feels off” into a clear explanation of the user experience and a practical treatment.

## Values

- **Calm** — the interface feels clear, uncluttered, and comfortable.
- **Focused** — the most important task leads; secondary content supports it.
- **Consistent** — similar controls and surfaces use similar patterns.
- **Delightful** — small moments guide, confirm, or orient the user.

These values involve trade-offs. Density can reduce calm, emphasis can reduce equal prominence,
consistency can hide a genuine special case, and delight can become distraction. Name the trade-off
when a design intentionally favors one value over another.

## Principles

1. **Quiet at rest, present on intent.** Keep secondary chrome subdued until the user needs it.
2. **Room to breathe.** Use spacing and grouping to reduce visual crowding.
3. **The interface explains itself, plainly and kindly.** Prefer clear labels and direct wording
   over unexplained symbols or jargon.
4. **One thing leads; the rest supports.** Establish a clear hierarchy for each page and component.
5. **Consistency signals meaning.** Reuse established patterns; make differences intentional.
6. **Accessibility is part of the design.** Support keyboard use, visible focus, readable contrast,
   and reduced motion.
7. **Delight earns its keep.** Motion and polish should guide, confirm, or orient the user.

## Applying the principles

Reason from the experience toward implementation:

1. Name the value that feels missing.
2. Identify the surface and the principle it breaks.
3. Choose a treatment that fits the role of that surface.
4. Use the existing Tailwind utilities and shared styles in `app/globals.css`.

The project's established visual language includes slate neutrals, indigo actions, semantic success
and error colors, rounded controls, and responsive Tailwind layouts. Reuse those patterns. Do not
introduce VS Code theme tokens, workbench components, or codicons into the application.

Examples:

- “The error is hard to distinguish from normal text” points to accessibility and clear status
  communication; add an explicit label or icon as well as color.
- “The secondary actions compete with the main form” points to hierarchy; reduce their prominence
  rather than changing the form's content.
- “The transition feels distracting” points to purposeful motion; simplify it or remove it, while
  honoring reduced-motion preferences.
- “These two forms feel unrelated” points to consistency; reuse their field, spacing, and validation
  patterns.

## Giving feedback

Describe the user impact, the affected surface, and the principle involved before suggesting a
specific style change. Keep one observation to one issue, and mention relevant viewport or
accessibility conditions when they affect the result.

When listing review findings, follow the shared
[reporting standard](../../instructions/reporting-standard.instructions.md).
