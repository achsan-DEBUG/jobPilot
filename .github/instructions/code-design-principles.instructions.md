---
description:
  Apply DRY and SOLID pragmatically across this project's Next.js, server, database, and browser
  layers.
applyTo: "app/**,lib/**,prisma/**,extension/**"
---

# Code Design Principles

Apply DRY and SOLID as guidance, not dogma. They exist to keep the codebase changeable, not to
justify premature abstractions. Prefer the simplest design that fits the current use case.

## DRY and reuse

- Extract shared logic only after genuine duplication appears; similar-looking code may evolve
  independently.
- Within a runtime layer, use the rule of three before extracting a helper. Extract earlier when a
  domain invariant would otherwise be implemented differently in the server action, API, or
  userscript.
- Keep validation and persistence rules at a shared server-side seam when multiple entry points need
  the same behavior.
- Keep database state canonical in Prisma/SQLite. Treat client presentation and AI analysis as
  replaceable or derived representations.
- Merge functions only when their core steps and change reasons are the same.

## Abstraction and reuse

- Give each domain concept one model and one owner. Before adding a type, identify the invariant it
  represents and why existing types cannot express it.
- Use established libraries for standard algorithms and mechanisms; keep adapters focused on
  project-specific behavior.
- Avoid preflight checks when the underlying operation already detects and reports the same failure.
- Do not add a generic repository, service layer, or dependency-injection framework for a single
  call site.
- Keep pure transformations separate from database, filesystem, and network side effects when that
  makes them easier to understand and test.

## SOLID

- **SRP:** Keep route rendering, request orchestration, persistence, and presentation concerns
  distinct. A module should have one primary reason to change.
- **OCP:** Extend typed domain behavior at its owning layer instead of threading unrelated
  conditionals throughout the application.
- **LSP:** Implementations must honor the contracts they claim; do not narrow inputs or invent
  success values.
- **ISP:** Keep request and result shapes focused on what each caller needs. Avoid oversized shared
  objects that couple unrelated routes.
- **DIP:** Pass dependencies explicitly when multiple implementations or test substitutes are
  useful. Do not add indirection when there is only one stable implementation.

## Refactor tripwires

- A function gains a second boolean flag: split it into intent-named operations.
- Multiple routes duplicate the same domain validation or mutation rule: move the rule behind a
  shared server-side function.
- An API response duplicates internal database models: define a focused transport shape.
- A module mixes rendering, persistence, and external AI calls: separate responsibilities that
  change for different reasons.
