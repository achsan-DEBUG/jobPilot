# This project's Copilot instructions

## Project overview

This project is a web application for tracking job applications, offers, and CV versions. It can
analyze how an offer matches a CV with local Ollama or optional Google Gemini support. A browser
userscript can save job offers to the application.

## Tech stack

- **Application:** Next.js 15 App Router, React 19, and strict TypeScript.
- **Styling:** Tailwind CSS 4 utilities, with shared base and component styles in
  [app/globals.css](../app/globals.css).
- **Persistence and validation:** Prisma with SQLite, and Zod at input boundaries.
- **AI integrations:** Local Ollama and optional Google Gemini.
- **Browser capture:** A userscript and standalone pages under `extension/`.
- **Tests:** Node.js built-in `node:test` and `node:assert`.

## Architecture and data ownership

The SQLite database managed through Prisma is the source of truth for saved offers and CV versions.
Keep derived analysis data reproducible from its stored inputs and avoid maintaining competing
copies of persisted state.

| Area                | Location     | Responsibility                                                    |
| ------------------- | ------------ | ----------------------------------------------------------------- |
| App Router          | `app/`       | Pages, layouts, server actions, and API route handlers            |
| Shared server logic | `lib/`       | Database access, validation schemas, AI integrations, and logging |
| Database            | `prisma/`    | Prisma schema, migrations, and SQLite configuration               |
| Browser capture     | `extension/` | Userscript and standalone offer views                             |
| CV data             | `data/CV/`   | CV source files used by the application                           |

Keep database access, secrets, and server-only integrations out of browser code. Use server
components by default; add client components only when browser-side interactivity requires them.
Keep mutations in server actions or route handlers, validate external input with Zod, and preserve
the distinction between the browser userscript and the Next.js application.

## Build and validate

Use the scripts that exist in `package.json`:

- `npm run dev` — start the local development server.
- `npm run lint` — run ESLint.
- `npm run format:check` — check formatting with Prettier.
- `npm run format` — format the repository with Prettier.
- `npm run typecheck` — type-check the TypeScript project.

Test files use Node.js's built-in test API, but `package.json` does not define a test script or a
verified aggregate test command. Do not claim `npm test` or a direct `node --test` run is supported
unless the test setup is made runnable. Do not refer to compile, package, or watch scripts unless
they are added to `package.json`.

## Conventions

- Follow the repository's Prettier configuration for formatting and quoting.
- Preserve the existing French language of user-facing UI. There is no localization framework; keep
  new user-facing copy consistent with the surrounding feature.
- Use strict types and Zod validation at untrusted input boundaries. Avoid unsafe casts and broad
  error suppression.
- Keep server-only code and credentials out of client components and browser scripts.
- Handle expected validation failures with the existing user-facing form or API error patterns. Do
  not hide unexpected errors behind success-shaped fallbacks.
- Protect CV content and other personal data. Do not log prompts or personal information; enable
  `TRACE` logging only for short-lived diagnostics because it can expose AI prompts and responses.
- Use the shared severity scale in
  [reporting-standard.instructions.md](instructions/reporting-standard.instructions.md) when
  reporting findings, risks, or open questions.
- Apply the pragmatic DRY/SOLID guidance in
  [code-design-principles.instructions.md](instructions/code-design-principles.instructions.md).

## Design and accessibility

- Reuse the Tailwind utilities and shared styles already established in `app/globals.css`.
- Keep semantic HTML, labels, keyboard access, visible focus, and reduced-motion behavior in mind
  for browser UI.
- See [design philosophy](skills/design-philosophy/SKILL.md) and
  [CSS layout guidance](skills/ux-css-layout/SKILL.md) for reusable visual principles.

## Git workflow

Commit history uses Conventional Commit subjects. Do not stage or commit changes on the user's
behalf unless asked. Do not claim that hooks, branch policies, or release workflows exist unless
they are present in the repository.

## Language

Use American English for technical prose. Keep user-facing copy in French when following the
existing application language.
