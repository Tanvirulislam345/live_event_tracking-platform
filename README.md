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

## Checks

```bash
npm install
npm run lint
npm run typecheck
npm test
```
