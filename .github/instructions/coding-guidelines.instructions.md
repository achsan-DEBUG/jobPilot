---
description:
  TypeScript and application coding guidelines for this project's Next.js app and browser scripts.
applyTo: "app/**,lib/**,extension/**"
---

# Coding Guidelines

## Types and validation

- Keep TypeScript strict. Prefer precise domain types and discriminated unions over loosely shaped
  objects.
- Validate form values, request bodies, and external AI responses with Zod at their boundaries.
- Avoid `any` and unsafe casts. Use `unknown` for untrusted values until they have been checked.
- Export a declaration only when another module needs it.
- Use the existing `@/*` import alias for project-root imports.

## Server and browser code

- Server components are the default. Use client components only for browser interaction that
  requires them.
- Keep database access, secrets, and server-only integrations out of client components and
  userscripts.
- Do not access browser globals from server-rendered code.
- Use asynchronous operations consistently with `async`/`await`.

## User-facing text

- Preserve the application's existing French UI. Use the same language and tone as the surrounding
  feature.
- There is no localization framework in this project; do not introduce one for isolated strings.
- Use clear, sentence-case labels and actionable validation messages.

## Errors and privacy

- Handle expected validation and not-found cases explicitly at the action or route boundary.
- Do not silently catch unexpected errors or return success-shaped fallbacks.
- Use `lib/logger.ts` for backend diagnostics. Never log secrets, CV text, or personal data.
- Treat AI prompts and responses as sensitive, especially when enabling `TRACE` logs.

## Documentation and style

- Follow the repository's Prettier configuration; do not manually enforce a conflicting quote or
  wrapping style.
- Add comments only when they explain a non-obvious constraint, side effect, or workaround.
- Add JSDoc when it clarifies a non-obvious public module contract; do not require boilerplate on
  every declaration.
- Keep functions and modules focused. Prefer a small clear implementation over arbitrary line-count
  or complexity limits.
