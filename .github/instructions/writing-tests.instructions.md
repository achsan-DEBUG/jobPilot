---
description:
  Write focused tests with this project's existing Node.js test runner and assertion patterns.
applyTo: "lib/**/*.test.ts"
---

# Writing Tests

## Runner and location

- Tests use Node.js's built-in `node:test` and `node:assert/strict`.
- Keep tests beside the existing library tests under `lib/`, named `*.test.ts`.
- There is no test script in `package.json` and a direct `node --test` invocation is not currently
  verified. Do not claim the suite passed until it runs with the repository's actual module
  resolution and server-only configuration.
- Do not add another test framework unless the project adopts it deliberately.

## Write

- Test observable behavior and one meaningful case per test.
- Prefer assertions on complete results and externally visible effects over implementation details.
- Use `t.mock` and injectable dependencies for network or console behavior. Restore environment
  changes and other shared state after each test.
- Cover success, validation, failure, and relevant boundary cases without adding tests that only
  restate constants or language behavior.
- Keep test data small and representative. Avoid real network calls and filesystem changes unless
  the test specifically covers them.
