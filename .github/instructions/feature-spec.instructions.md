---
description:
  Write implementation-ready feature specs for this project's web app, data model, and browser
  integrations.
---

# Feature Spec Guidelines

A feature spec should let an engineer implement and test the behavior without guessing. Keep it
concise, link to existing code where useful, and distinguish confirmed behavior from open decisions.

## Suggested sections

1. **Summary** — problem, intended user, and outcome.
2. **Goals and non-goals** — scope boundaries for this change.
3. **User stories and acceptance criteria** — use independently testable Given/When/Then scenarios,
   including validation and failure paths.
4. **Business rules** — state rules the application must enforce.
5. **Data and persistence impact** — Prisma models, SQLite migrations, and data compatibility.
6. **Application impact** — affected App Router pages, server actions, route handlers, browser
   components, or userscript behavior.
7. **External integrations and privacy** — API contracts, authentication, AI providers, secrets, and
   personal data handling.
8. **UX and accessibility** — page flow, forms, keyboard use, status feedback, and responsive
   behavior.
9. **Test strategy** — focused Node tests and any route or browser-level checks available in the
   project.
10. **Risks and open questions** — list only concrete items requiring a decision or mitigation.

## Acceptance criteria

Each criterion must be independently verifiable. Cover the normal path and meaningful invalid input,
authorization, duplicate, not-found, and external-service failure cases where relevant.

```text
Given an offer with a URL that is already saved
When the userscript submits the offer
Then the API returns a conflict response and does not create a duplicate
```

Do not assume a spec status lifecycle, roadmap, ADR process, or agent ownership convention unless
the repository establishes one or the user requests it.
