# Live Event Ticketing Platform

Customers hold seats, pay and get tickets. Organizers see the sales of their events.

Built with Next.js, NestJS, PostgreSQL, Redis and Docker.

<p>
  <img src="docs/seat-map-desktop.png" alt="Seat map on a desktop" height="420">
  <img src="docs/seat-map-phone.png" alt="Seat map on a phone" height="420">
</p>

Other documents: [DECISIONS.md](DECISIONS.md), [ANSWERS.md](ANSWERS.md) and [PERFORMANCE.md](PERFORMANCE.md).

## Setup and run

You need Docker. For the tests you also need Node.js 22 or newer.

1. Create the settings file and fill in the values under "Required by Docker Compose":

   ```bash
   cp .env.example .env
   ```

2. Start everything:

   ```bash
   docker compose up --build
   ```

3. Open http://localhost:3000 and sign in with a test account.

| Role            | Email                   |
| --------------- | ----------------------- |
| Customer        | `customer@example.com`  |
| Second customer | `customer2@example.com` |
| Organizer       | `organizer@example.com` |

The password of all three is the `SEED_USER_PASSWORD` from your `.env`. The venue and the bookings B1 to B6 are loaded
at the first start. To stop everything, run `docker compose down`. Your data stays.

## Test by hand

1. **Buy tickets:** sign in as the customer, open Dhaka Winter Concert, choose seats and hold them. Pay on the test page
   and the tickets appear.
2. **Cancel:** open My bookings, choose the booking and cancel a seat. The refund is shown first.
3. **Live seat map:** open the same event as the second customer in a private window. Hold a seat in one window and it
   changes in the other.
4. **Late payment:** set `LATE_WEBHOOK_SECONDS=10` in `.env` and start again, so the late button on the pay page does
   not take 9 minutes.
5. **Reports:** sign in as the organizer and open the event.

To see the reports with 200,000 paid bookings, run this once. Then open Large Test Event as the organizer and choose
1 year:

```bash
docker compose run --rm db-setup node dist/database/commands/seed-large-event.js
```

To load a different venue, put its JSON file in `apps/api/venues/` and run:

```bash
docker compose run --rm db-setup node dist/database/commands/load-venue.js venues/chattogram-theatre-night.json
```

## Run the automated tests

Docker must be running. The tests use their own temporary database, so they never touch your data. Install once:

```bash
npm install
npx playwright install chromium
```

Run all tests with one command. It runs the API tests and then the browser tests:

```bash
npm test
```

Print the answers to Q1 to Q7:

```bash
npm run answers
```

Check the code:

```bash
npm run lint
npm run typecheck
```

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

- PostgreSQL decides who owns a seat.
- Redis carries the jobs and the live seat changes. It also counts the holds of each account.
- The worker creates tickets, ends expired holds and sends the webhooks of the fake gateway.

## Database

Money is stored in poisha (1 BDT = 100 poisha). The diagram shows the most important
columns. The full schema is in `apps/api/src/database/schema/`.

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
  sections ||--o{ booking_seats : "is saved in"
  booking_seats ||--o| tickets : gets
  booking_seats ||--o| refunds : gets

  users {
    text email
    enum role
  }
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
  seat_rows {
    text label
    int position
  }
  seats {
    int number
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
    int seat_id
    int section_id
    int net_poisha
    timestamptz released_at
  }
  payments {
    text reference
    enum status
    text problem
  }
  tickets {
    uuid id
  }
  refund_tiers {
    int min_hours_before
    int refund_bps
  }
  refunds {
    int refund_bps
    int amount_poisha
  }
  webhook_events {
    text event_id
    text payment_reference
    text raw_body
    enum outcome
  }
```

`webhook_events` has no foreign key, because it also keeps a webhook with an unknown payment reference.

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
| `events`             | Unique `slug`                                                                   | Two events with one address                         |
| `sections`           | Unique `event_id`, `name`                                                       | Two sections with one name in an event              |
| `seat_rows`          | Unique `event_id`, `label` and its section belongs to the same event            | Two rows with one name or a row in a wrong event    |
| `seats`              | Unique `row_id`, `number`                                                       | Two seats with one name                             |
| `promotions`         | Unique `event_id`, `priority` and unique `event_id`, `coupon_code`              | A tie without a winner or two coupons with one code |
| `refund_tiers`       | Unique `event_id`, `min_hours_before`                                           | Two percentages for the same moment                 |
| `users`              | Unique `email`, always lower case                                               | Two accounts with one address                       |

Checks also keep every percentage between 0% and 100% and every price at zero or more.

### Indexes

PostgreSQL also creates an index for every unique rule above.

| Index                                         | Used for                                                      |
| --------------------------------------------- | ------------------------------------------------------------- |
| `bookings (event_id, paid_at, id)`, only paid | Reports by date and the pages of the booking list             |
| `bookings (expires_at)`, only held            | The worker that ends expired holds every second               |
| `payments (id)`, only with a problem          | The list of payment problems                                  |
| `webhook_events (event_id)`                   | Finding every delivery of one event                           |
| `webhook_events (payment_reference)`          | Finding every event of one payment                            |
| Foreign keys such as `payments (booking_id)`  | Joins, because PostgreSQL does not index a foreign key itself |

## Sign-in

I use a JWT. The browser keeps it in an `httpOnly` cookie for 8 hours.

- The API and the WebSocket can check a JWT without a database query.
- JavaScript in the page cannot read an `httpOnly` cookie. It could read `localStorage`.
- The bad side is that one token cannot be cancelled before its 8 hours end.

## Trade-offs

- **I lock the whole row and not only the seats.** Two customers in the same row wait for each other for a moment, but
  the lonely seat rule stays correct.
- **The price is saved with the booking.** A later price change does not change old bookings.
- **After a lost connection the browser loads the whole seat map again.** It is more data but less code.
- **The booking list has only Next and Previous.** There is no jump to a page number, but every page is fast.
- **Docker Compose runs the development mode.** Code changes appear at once, but the first page is slower.

## What is unfinished

- `REVIEW.md` (Part G) is missing. The code is Python with Django and I do not work with it.
- Refunds are calculated and shown, but no money is sent back.
- There is no sign-up, password reset or limit for sign-in attempts.
- Tickets are not sent by email.
- There is no live demo and no waiting list.

## Time spent

About 11.5 hours between 26 and 27 December 2026.
