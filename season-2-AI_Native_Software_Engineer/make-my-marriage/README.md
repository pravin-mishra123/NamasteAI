# Make My Marriage

Make My Marriage is an India-first wedding planning application with one shared
workspace per wedding and link-based access for guests.

The scaffold contains the Next.js application shell. It renders three
placeholders at `/`, `/login`, and `/dashboard`. The login and dashboard routes
are public placeholders until the authentication milestone.

## Local development

Use Node.js 24.24.0 and its bundled npm 11.21.3. Run commands from this folder.
On Windows, use `npm.cmd` if PowerShell blocks the npm script shim.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). The scaffold builds without
provider credentials. `.env.example` lists environment variables reserved for
later milestones. Put local secrets in an ignored `.env.local` and configure
isolated credentials for preview and production when those environments exist.

## Checks

```sh
npm run format:check
npm run lint
npm run typecheck
npm test
npm run build
```

Run `npm start` to serve the production build locally.

## Project guidance

Route groups in `src/app/` organize the shell. `src/components/ui/` holds
shadcn/ui primitives. Add feature modules and server directories when their
first functional slice lands. See [AGENTS.md](AGENTS.md) for the intended
boundaries, including the two auth directories.

The [PRD](docs/PRD.md), [system design](docs/SYSTEM_DESIGN.md),
[database design](docs/DATABASE_DESIGN.md), [ERD](docs/ER_DIAGRAM.md), and
[API specification](docs/API_SPECIFICATION.md) are in `docs/`. The
[OpenAPI draft](../Make_My_Marriage_API_Design_v1.0.openapi.yaml) is alongside
the Season 2 exports.
