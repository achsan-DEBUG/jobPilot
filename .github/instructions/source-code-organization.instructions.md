---
description:
  This project's Next.js architecture, data ownership, server/client separation, and folder
  responsibilities.
applyTo: "app/**,lib/**,prisma/**,extension/**"
---

# Source Code Organization

This project is a Next.js App Router application with a browser userscript. Keep application pages,
server operations, persistence, and browser code in their existing layers.

## State ownership

- Prisma and SQLite own persisted offers, CV versions, and application history.
- Treat analysis results as derived data; keep enough input and model information to explain or
  reproduce them.
- Do not maintain a second mutable copy of database state in the browser unless a feature requires
  it.
- Keep personal CV data and AI prompts out of logs and client-visible responses.

## Folder responsibilities

| Location     | Responsibility                                                | Runtime                                          |
| ------------ | ------------------------------------------------------------- | ------------------------------------------------ |
| `app/`       | App Router pages, layouts, server actions, and route handlers | Server by default; client components when needed |
| `lib/`       | Database access, validation, logging, and AI integrations     | Server unless explicitly browser-safe            |
| `prisma/`    | Prisma schema, migrations, and SQLite setup                   | Build/server                                     |
| `extension/` | Offer-capture userscript and standalone browser pages         | Browser                                          |
| `data/CV/`   | CV source files used by the application                       | Local data                                       |

## Runtime boundaries

- Keep Prisma, environment secrets, Ollama/Gemini credentials, and server-only integrations out of
  client components and `extension/`.
- Use server components by default. Add `"use client"` only for browser APIs, local interaction
  state, or event handlers that require it.
- Keep mutations in server actions or route handlers. Validate form and request data before using
  it, and return errors using the surrounding action or API pattern.
- Route handlers are external boundaries: authenticate where required, validate request bodies, and
  return appropriate status codes.
- Keep reusable pure transformations free of database and network side effects where practical.

## Adding code

- Put route-specific UI and operations beside their route under `app/`.
- Put shared server-side integrations and logic in `lib/`; keep browser-safe code separate from
  server-only modules.
- Update `prisma/schema.prisma` and add a migration when persisted data shape changes.
- Keep the userscript's API contract aligned with the corresponding route handler.
- Add focused tests in the existing `lib/*.test.ts` pattern for behavior changes.
