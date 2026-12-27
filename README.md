# Live Event Ticketing Platform

Seat holds, pricing, payments, live updates and reports.

<p>
  <img src="docs/seat-map-desktop.png" alt="Seat map on a desktop" height="420">
  <img src="docs/seat-map-phone.png" alt="Seat map on a phone" height="420">
</p>

| File             | What it holds                                              |
| ---------------- | ---------------------------------------------------------- |
| `DECISIONS.md`   | The answers to C1 to C4 and D1 to D7                       |
| `ANSWERS.md`     | The answers to Q1 to Q7, printed by `npm run answers`      |
| `PERFORMANCE.md` | The slowest report query before and after the optimization |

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

Code changes appear without a rebuild. A change in `apps/web/src` appears in the open page at once. A change in
`apps/api/src` restarts the API and the worker by itself. Run `docker compose up --build` again only after changing a
package, a config file or a migration. The other steps of both Dockerfiles build small images for a real server.

## Test accounts

| Role            | Email                   |
| --------------- | ----------------------- |
| Customer        | `customer@example.com`  |
| Second customer | `customer2@example.com` |
| Organizer       | `organizer@example.com` |

The password of all three is the `SEED_USER_PASSWORD` you set in `.env`.

## Architecture

```mermaid
flowchart LR
  browser["Browser"]
  web["Web<br/>Next.js"]
  api["API<br/>NestJS"]
  worker["Worker<br/>NestJS"]
  postgres[("PostgreSQL")]
  redis[("Redis")]

  browser -->|pages| web
  browser <-->|REST and WebSocket| api
  api -->|bookings, payments, reports| postgres
  api <-->|jobs, seat changes, hold limit| redis
  worker <-->|jobs, seat changes| redis
  worker -->|tickets, expired holds| postgres
  worker -->|signed webhooks of the fake gateway| api
```

- **PostgreSQL decides who owns a seat.** Row locks and unique indexes work the same with one API server or ten.
- **Redis only carries messages.** It holds the jobs, passes seat changes to every API server and counts the holds of
  each account. Losing it never loses a payment, because the worker looks for paid bookings without tickets.
- **The worker does what no customer waits for:** it creates tickets, ends expired holds and sends the webhooks of the
  fake gateway.
- **The rules are plain functions.** The seat rules, the prices and the refunds use no database and no clock, so the
  tests call them directly.

The way of one booking:

```mermaid
sequenceDiagram
  participant B as Browser
  participant A as API
  participant P as PostgreSQL
  participant W as Worker

  B->>A: Hold E-5 and E-6
  A->>P: Lock row E, check the rules, save the hold and its price
  A-->>B: Hold with its end time
  B->>A: Pay on the fake gateway page
  W->>A: Signed webhook
  A->>P: Save the event, the payment and the paid booking together
  W->>P: Create one ticket per seat
  B->>A: Ask for the result
  A-->>B: Booking with tickets
```

## Database

Money is stored in whole poisha (1 BDT = 100 poisha) and percentages in basis points (2.5% = 250).

```mermaid
erDiagram
  users ||--o{ events : organizes
  users ||--o{ bookings : makes
  events ||--o{ sections : has
  events ||--o{ promotions : offers
  events ||--o{ refund_tiers : has
  events ||--o{ bookings : receives
  sections ||--o{ seat_rows : has
  sections ||--o{ promotion_sections : "is in"
  promotions ||--o{ promotion_sections : "applies to"
  seat_rows ||--o{ seats : has
  seats ||--o{ booking_seats : "is booked as"
  bookings ||--o{ booking_seats : contains
  bookings ||--o{ payments : "is paid by"
  booking_seats ||--o| tickets : gets
  booking_seats ||--o| refunds : gets

  events {
    text slug
    timestamptz starts_at
    text time_zone
    int max_seats_per_booking
    int hold_minutes
    int seat_map_version
  }
  sections {
    text name
    int price_poisha
  }
  promotions {
    enum scope
    int discount_bps
    timestamptz ends_at
    text coupon_code
  }
  bookings {
    enum status
    timestamptz expires_at
    timestamptz paid_at
    text idempotency_key
    int payable_poisha
  }
  booking_seats {
    int net_poisha
    timestamptz released_at
  }
  payments {
    text reference
    enum status
    text problem
  }
  refunds {
    int refund_bps
    int amount_poisha
  }
```

The diagram shows only the most important columns. `webhook_events` stands alone on purpose: it keeps every verified
webhook, also one with an unknown payment reference. The full schema is in `apps/api/src/database/schema/`.

### Constraints

| Table                | Rule                                                                            | What it prevents                                    |
| -------------------- | ------------------------------------------------------------------------------- | --------------------------------------------------- |
| `booking_seats`      | One row per `seat_id` where `released_at` is empty                              | Selling a seat twice                                |
| `booking_seats`      | Unique `booking_id`, `seat_id`                                                  | The same seat twice in one booking                  |
| `bookings`           | Unique `customer_id`, `idempotency_key`                                         | Two holds from one repeated request                 |
| `bookings`           | `paid_at` is set exactly when the status is paid, partly cancelled or cancelled | A paid booking without a time or the opposite       |
| `bookings`           | Payable is whole BDT and subtotal is gross minus the seat discount              | A price that does not add up                        |
| `bookings`           | `expires_at` is after `created_at`                                              | A hold that ends before it starts                   |
| `payments`           | One `SUCCEEDED` and one `PENDING` payment per booking                           | Counting a payment twice                            |
| `payments`           | Unique `reference`                                                              | A webhook that fits two payments                    |
| `payments`           | `problem` is set exactly for a wrong amount or a refund due                     | A problem without a reason                          |
| `tickets`, `refunds` | Unique `booking_seat_id`                                                        | Two tickets or two refunds for one seat             |
| `seat_rows`          | Unique `event_id`, `label` and its section belongs to the same event            | Two rows with one name or a row in a wrong event    |
| `seats`              | Unique `row_id`, `number`                                                       | Two seats with one name                             |
| `promotions`         | Unique `event_id`, `priority` and unique `event_id`, `coupon_code`              | A tie without a winner or two coupons with one code |
| `refund_tiers`       | Unique `event_id`, `min_hours_before`                                           | Two percentages for the same moment                 |
| `users`              | Unique `email`, always lower case                                               | Two accounts with one address                       |

Checks also keep every percentage between 0% and 100% and every price at zero or more.

### Indexes

PostgreSQL creates an index for every unique rule above. These are added for reading:

| Index                                         | Used for                                                      |
| --------------------------------------------- | ------------------------------------------------------------- |
| `bookings (event_id, paid_at, id)`, only paid | Reports by date and the pages of the booking list             |
| `bookings (expires_at)`, only held            | The worker that ends expired holds every second               |
| `payments (id)`, only with a problem          | The list of payment problems                                  |
| `webhook_events (event_id)`                   | Finding every delivery of one event                           |
| `webhook_events (payment_reference)`          | Finding every event of one payment                            |
| Foreign keys such as `payments (booking_id)`  | Joins, because PostgreSQL does not index a foreign key itself |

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
until the event. The large test event sold earlier, so choose 90 days there. The tab "Paid bookings" lists and searches the
bookings of the same days.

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

GitHub Actions runs the same checks on every push (`.github/workflows/checks.yml`).

## Trade-offs

- **Locking the whole row is slower than locking seats.** Two customers in the same row wait for each other for a few
  milliseconds. Only this keeps the lonely seat rule correct (C1).
- **Prices are saved with the booking.** The data is stored twice, but a later price change never changes an old booking.
- **A browser that missed a message loads the whole map.** This sends more data than a history of changes but needs much
  less code (D6).
- **The booking list has no page numbers.** It goes only forward and back. Every page is equally fast (C4).
- **Reports read the live tables.** The numbers are always current. With far more bookings I would add a daily summary.
- **The web app loads its data in the browser.** The API checks every permission in one place, but a page shows a
  skeleton first.
- **Docker Compose starts the development mode.** Code changes appear at once, but the first page is slower than in a
  build for a real server.

## What is unfinished

- **`REVIEW.md` (Part G) is missing.** The code is Python with Django, which I do not work with, so I left it out instead
  of handing in a review I cannot stand behind.
- **No real money moves.** A refund is calculated, saved and shown, but no gateway pays it out. The organizer sees the
  payments that need a refund and has to handle them.
- **There is no sign-up or password reset.** The accounts come from the seed command.
- **Sign-in attempts are not limited.** Only holds are limited, as the brief asks. A real site needs both.
- **Tickets are shown on the booking page** and are not sent by email.
- **The optional extras are not built:** a live demo and a waiting list.

## Time spent

TODO: real hours
