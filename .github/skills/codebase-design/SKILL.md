---
name: codebase-design
description:
  Use for substantial module, interface, or architecture decisions where comparing two concrete
  designs will reduce risk. Do not use for routine implementation or bug fixes.
---

# Codebase Design

Use this skill only when the cost of choosing the wrong shape is significant, such as:

- a new shared module or integration seam;
- changing an existing public interface or data ownership;
- adding a dependency or adapter;
- a refactor that will affect multiple callers or tests.

Do not use this process for routine components, formatting, or straightforward bug fixes.

## Design twice

Before implementing a consequential design, compare two materially different options:

1. Frame the problem, constraints, dependencies, and rejection criteria.
2. Sketch two concrete designs.
3. Compare them with these criteria:
   - simplicity at the caller;
   - complexity hidden behind the implementation;
   - change locality;
   - testability;
   - fit with existing project conventions;
   - implementation and migration cost.
4. Choose the stronger design and implement it.

Keep the comparison proportional. A short written or verbal comparison is enough for most decisions.
Do not create an ADR or spawn sub-agents unless the decision is sufficiently large and the extra
process adds value.

For this project, prefer the smallest design that preserves the existing architecture:

- keep persisted state canonical in Prisma and SQLite;
- keep server-only database, AI, and credential logic out of browser code;
- keep pure transformations separate from I/O where it improves testing;
- prefer server actions or route handlers already established by the application;
- do not introduce a generic repository, dependency-injection framework, or adapter unless a real
  implementation or test need exists.

## Module shape

Prefer a small, clear interface behind meaningful implementation. A module is too shallow if callers
must learn most of its implementation details or repeat domain rules. A module is unnecessarily deep
if it adds abstractions without reducing real complexity.

Before adding a seam or adapter, verify that behavior actually varies or can be replaced. One
implementation and no test requirement do not justify indirection.

## Test through the design

Use the interface and observable behavior as the test surface. Test success and meaningful failure
cases, including validation and external-service failures where relevant. Avoid tests that restate
implementation details.

For more detail, use [DEEPENING.md](DEEPENING.md). Optional sub-agent workflows in
[DESIGN-IT-TWICE.md](DESIGN-IT-TWICE.md) are not required.
