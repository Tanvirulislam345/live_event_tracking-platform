# Live Event Ticketing Platform

Seat holds, pricing, payments, live updates and reports.

## Start everything

1. Create your own settings file and fill in the values. The comments in it explain each one.

   ```bash
   cp .env.example .env
   ```

2. Start all services:

   ```bash
   docker compose up --build
   ```

- Web: http://localhost:3000
- API health check: http://localhost:4000/health
- PostgreSQL is published on port 5433 and Redis on port 6380, to avoid clashing with local installs.

`.env` holds every sensitive value and is never committed. PostgreSQL saves its password the first
time it starts, so changing it later also needs a new database volume.

`docker compose up` also creates the tables and loads the venue from the brief. Running it again
changes nothing that already exists.

## Load a different venue

Put a JSON file in `apps/api/venues/` (copy an existing one as a start), then:

```bash
docker compose run --rm db-setup node dist/database/commands/load-venue.js venues/chattogram-theatre-night.json
```

## Change the database schema

Edit `apps/api/src/database/schema/`, then create the SQL file and review it before committing:

```bash
npm run db:generate -w api -- --name describe_the_change
```

## Checks

The tests start their own temporary PostgreSQL, so Docker must be running. They never touch your data.

```bash
npm install
npm run lint
npm run typecheck
npm test
```
