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

`docker compose up` also creates the tables, the venue from the brief, the test accounts and the paid bookings B1 to
B6. Running it again keeps the venue and the bookings as they are and gives the test accounts the
current password from `.env`. The six bookings belong to `customer@example.com`. Their dates come from
the brief, so they are between 30 December 2026 and 10 January 2027.

## Work on the code

`docker compose up` runs the finished build, so it shows a code change only after `--build`. To see changes by
themselves, turn on live updates once on your computer:

```bash
ln -s compose.dev.yaml compose.override.yaml
```

Docker Compose reads `compose.override.yaml` by itself, so from then on `docker compose up` is enough. A change in
`apps/web/src` appears in the open page at once. A change in `apps/api/src` restarts the API and the worker by itself.
Add `--build` only after changing a package, a config file or a migration.

To run the finished build again, use `docker compose -f compose.yaml up --build`.

## Test accounts

| Role            | Email                   |
| --------------- | ----------------------- |
| Customer        | `customer@example.com`  |
| Second customer | `customer2@example.com` |
| Organizer       | `organizer@example.com` |

The password of all three is the `SEED_USER_PASSWORD` you set in `.env`.

## Sign-in

Sign-in uses a signed token (JWT) that the browser keeps in an `httpOnly` cookie for 8 hours.

- **Why a JWT:** the API and the WebSocket can check it without a database query on every request.
- **Why a cookie:** scripts in the page cannot read an `httpOnly` cookie, unlike `localStorage`.
  `SameSite=Lax` stops other websites from sending it with a POST request.
- **Trade-off:** one token cannot be cancelled before it expires, so its life is short. Logout deletes
  the cookie in that browser.
- **Default is closed:** every route needs sign-in unless it is marked `@Public()`.

## Test payments

`POST /holds/:id/payments` returns the address of a pay page on the API server. It is a fake gateway and
moves no real money. Its four buttons succeed, fail, send the webhook twice or send it after 9 minutes.
Set `LATE_WEBHOOK_SECONDS=10` in `.env` to skip most of that wait.

The worker sends the webhooks and creates the tickets, so it must be running.

After pressing a button, the link on the pay page leads back to the checkout. The checkout asks the server for
the result every 2 seconds.

## Bookings

- `GET /bookings` lists the 100 newest bookings of the signed-in customer. A hold that ended before the customer
  tried to pay is left out.
- `GET /bookings/:id` returns one booking with its price, seats, tickets, refunds and payments. It also sends the
  time of the server, which the countdown uses. The booking of another customer answers 404.
- `POST /bookings/:id/refund-preview` shows the refund for some seats and `POST /bookings/:id/cancellations`
  cancels them.

## Live updates

- `GET /events` lists the events and `GET /events/:slug/seat-map` returns every seat with its state and the
  version of the map.
- A browser opens a WebSocket (Socket.IO) with its sign-in cookie, sends `watch-seat-map` with the event slug
  and then loads the seat map.
- `seats-changed` carries the changed seats and the new version. `seat-map-version` repeats the current version
  every 5 seconds. Decision D6 explains how a browser uses it to notice a missed message.
- The connection ends when the sign-in expires. An organizer can watch only their own events.
- Changes travel from the API and the worker through Redis to every API server. If Redis is down, seats can
  still be sold and the maps correct themselves within 5 seconds.
- The worker ends expired holds every second, so open maps show the seats as free. Selling does not wait for it.

## Reports

Sign in as the organizer and open an event to see the dashboard at `/events/:slug/dashboard`. It first shows the 30 days
until the event. The large test event sold earlier, so choose 90 days there.

Only the organizer of the event can read them. `from` and `to` are days in the time zone of the event and both are
included. A range can have at most 366 days.

- `GET /events/:slug/reports/days?from=2026-12-30&to=2027-01-15` returns bookings, revenue (payable) and refunds for
  every day, also for days without sales. A refund belongs to the day of the cancellation.
- `GET /events/:slug/reports/sections` returns the seats sold and the occupancy of each section for bookings paid in
  the range. Cancelled seats do not count.
- `GET /events/:slug/reports/bookings` lists the paid bookings, newest first. Optional: `email` (a part is enough),
  `status`, `limit` (up to 100) and `cursor`, which is the `nextCursor` of the page before.
- `GET /events/:slug/reports/payment-problems` lists payments with a wrong amount or a refund due, with the reason. It
  has no date range, so an old problem stays visible.

To try them with 200,000 paid bookings, create the large test event. It takes about a minute and customers cannot see it:

```bash
docker compose run --rm db-setup node dist/database/commands/seed-large-event.js
```

`PERFORMANCE.md` shows the measurements.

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

The tests start their own temporary PostgreSQL and Redis, so Docker must be running. They never touch your data.

```bash
npm install
npx playwright install chromium
npm run lint
npm run typecheck
npm test
```

`npm test` runs the API tests first and then the browser tests. The browser tests build the real apps and
start them on ports 4200 and 3200, so they can run beside `docker compose up`. To run one part:

```bash
npm test -w api
```

```bash
npm test -w web
```
