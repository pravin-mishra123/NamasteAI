# Make My Marriage engineering instructions

Run commands from the Make My Marriage app root. Use the Node version in
`.nvmrc` and the committed npm lockfile.

## Application boundaries

- Keep `src/app/` for routing, layouts, and thin HTTP or UI entry points. Route
  Handlers translate HTTP requests and responses. Put reusable business rules
  in their owning domain module.
- Keep server infrastructure in `src/server/`. Use `src/server/auth/` for
  reusable request identity, session cookie handling, and authorization guards.
  Use `src/server/modules/auth/` for account workflows such as signup, login,
  and password recovery, and for models owned by that feature.
- Put Mongoose models in the owning domain module. Keep persistence, secrets,
  and privileged integrations out of the browser import graph. Mark sensitive
  entry points with `server-only` when the first server module lands.
- Add API files and domain directories when behavior needs them. Start with
  the smallest feature design and introduce repositories, services, or
  interfaces when they have a distinct responsibility.
- Keep `src/lib/` for narrowly named, browser-safe code shared across features,
  such as public contracts or class-name composition. Keep single-feature
  helpers beside their callers.

## Product and API rules

- Derive wedding scope from validated server identity or a scoped guest link.
  Apply it to reads, writes, aggregates, and linked-record checks.
- Keep signup open without mandatory email verification. Apply the approved
  invitation and credential recovery rules when the account feature lands.
- Use versioned REST Route Handlers and explicit public DTOs. Keep secrets,
  signed URLs, and raw guest tokens out of application logs.
- Consult the [product requirements](docs/PRD.md),
  [system design](docs/SYSTEM_DESIGN.md),
  [database design](docs/DATABASE_DESIGN.md), and
  [API specification](docs/API_SPECIFICATION.md). Record unresolved contract
  choices before implementing the affected workflow.

## Project status

- Read [Project status](docs/PROJECT_STATUS.md) before starting a major feature.
- Whenever a major feature is added or materially changed, update that file
  in the same change. Refresh the current status and last-updated date, then
  append a dated milestone or update the existing entry for work in progress.
- Preserve completed milestones. Record what works, what was verified, and
  what remains. Distinguish demos and placeholders from working features.
  Routine fixes only need an entry if they change a milestone's status.

## Verification

Run `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test`,
and `npm run build` before handing off application changes. On Windows, use
`npm.cmd` when PowerShell blocks the npm script shim.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
