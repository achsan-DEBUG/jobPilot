---
description: Reuse this project's Next.js, Prisma, Zod, Tailwind, and error-handling patterns.
applyTo: "app/**,lib/**,extension/**"
---

# Best Practices

## Rendering and actions

- Prefer server components and server-rendered data. Use client components only when browser-side
  interaction or APIs require them.
- Put form mutations in server actions and external integrations in route handlers. Revalidate
  affected paths after successful mutations.
- Keep forms usable with native HTML controls and server actions; do not add client state for
  behavior the browser already provides.

## Persistence and validation

- Access the database through the existing Prisma client in `lib/db.ts`.
- Validate form data and request bodies with Zod before database writes or external calls.
- Handle uniqueness and missing-record cases explicitly. Do not turn unexpected database failures
  into success-shaped responses.
- Keep API authentication and request validation at the route boundary. Do not expose server secrets
  to browser code.

## Browser userscript

- Keep the userscript's payload and authentication header in sync with the receiving API route.
- Treat page content collected by the userscript as untrusted input.
- Report network and API failures clearly; do not silently discard captured offers.

## Styling and accessibility

- Reuse shared styles in `app/globals.css` and existing Tailwind utility patterns.
- Use semantic HTML before adding ARIA roles. Give form controls labels and icon-only actions
  accessible names.
- Keep keyboard focus visible and avoid conveying status by color alone.
- See the accessibility and CSS layout instructions for detailed guidance.

## Errors and logging

- Handle errors at boundaries such as server actions, route handlers, and external AI calls.
- Use the existing logger in `lib/logger.ts` for backend diagnostics; do not log CV content, AI
  prompts, credentials, or other personal data.
- Show actionable validation errors using the established form or API response pattern.
- Do not swallow unexpected errors or replace them with a generic success result.

## Documentation

- Document every function, type, class, interface, and variable.
- In JavaScript and TypeScript, use JSDoc.
- In other languages, use that language's conventional documentation comments.
