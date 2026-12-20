# Make My Marriage

Make My Marriage is an India-first wedding planning application with one shared
workspace per wedding and link-based access for guests.

See [Project status](docs/PROJECT_STATUS.md) for completed features and remaining
work. After signup or login, organizers can create a wedding, edit its details
and view the countdown on the protected dashboard. Open Events to add a
ceremony or view the schedule in the wedding time zone.

## Local development

Use Node.js 24.24.0 and its bundled npm 11.21.3. Run commands from this folder.
On Windows, use `npm.cmd` if PowerShell blocks the npm script shim.

```sh
npm ci
npm run db:dev
```

The database command downloads MongoDB on first use and starts a single-node
replica set on loopback only. Keep it running in a separate terminal. Its data
persists in the ignored `.local-mongo/` directory. Use test accounts only.
Alternatively, use a dedicated development Atlas connection string in
`MONGODB_URI`. Set `DB_NAME="mmm-db"` in `.env.local`. This overrides the database
in the URI for both the application and the index command. Restart the app after
changing database settings. Existing data stays in its original database.

Copy `.env.example` to `.env.local` if absent. Set `SESSION_SECRET` to the output
of `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`.
Run `npm run dev` and open [signup](http://localhost:3000/signup) using the
exact origin configured in `APP_URL`. Local requests share one signup rate limit.

Development creates indexes automatically. Before serving production traffic,
set `MONGODB_URI` and `DB_NAME` in the deployment shell and run `npm run db:indexes` to
create the unique, expiry and lookup indexes. This command does not drop indexes.
Use separate credentials, HTTPS origins and replica sets per environment.

## Checks

```sh
npm run format:check
npm run lint
npm run typecheck
npm test
npm run test:integration
npm run build
```

The integration suite launches a separate temporary MongoDB replica set.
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
