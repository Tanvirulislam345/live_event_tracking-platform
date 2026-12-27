# Performance

Part F asks for every report in under 300 ms with 200,000 paid bookings.

## The data

This command creates the large test event. Its code is in `apps/api/src/database/commands/seed-large-event.ts`.

```bash
docker compose run --rm db-setup node dist/database/commands/seed-large-event.js
```

The event has 200,000 paid bookings, 480,000 booked seats, 581,300 seats in the hall and 40,000 customers.

## Every report

These are the times of whole API requests in the TC-22 test. Each one is the middle one of 5 runs. The dates cover all
200,000 bookings.

| Report                               | Time  | SQL queries |
| ------------------------------------ | ----- | ----------- |
| Revenue, bookings and refunds by day | 64 ms | 3           |
| Seats sold and occupancy by section  | 64 ms | 3           |
| Booking list, first page of 100      | 8 ms  | 3           |
| Booking list, page 5,000             | 5 ms  | 3           |
| Booking list, search by email        | 6 ms  | 3           |
| Payments that need a check           | 2 ms  | 2           |

The number of queries is the same for 10 rows and for 100 rows and for 1 day and for 91 days.

## The slowest query: seats sold by section

| Before | After |
| ------ | ----- |
| 210 ms | 72 ms |

I ran each query 7 times with `EXPLAIN ANALYZE` in PostgreSQL 18 on an Intel i5-12400 and took the middle time. To run
them, create the large event, open `psql` and choose the event first:

```bash
docker compose exec postgres sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
```

```sql
analyze;
select id as event_id from events where slug = 'large-test-event' \gset
```

### Before

This is the same report without the column `booking_seats.section_id`. The column was added before the first version of the
report, so this query was only used for the comparison.

```sql
explain (analyze, costs off, buffers off)
select sections.name, count(*) as total_seats, count(bookings.id) as sold_seats
from sections
join seat_rows on seat_rows.section_id = sections.id
join seats on seats.row_id = seat_rows.id
left join booking_seats on booking_seats.seat_id = seats.id
  and booking_seats.released_at is null
left join bookings on bookings.id = booking_seats.booking_id
  and bookings.paid_at >= '2026-10-01 00:00+06'
  and bookings.paid_at < '2026-12-31 00:00+06'
where sections.event_id = :event_id
group by sections.id;
```

```
Planning Time: 1.690 ms
Execution Time: 209.772 ms
```

PostgreSQL has to read all 581,300 seats to find the section of each sold seat.

### After

```sql
explain (analyze, costs off, buffers off)
select booking_seats.section_id, count(*) as sold_seats
from bookings
join booking_seats on booking_seats.booking_id = bookings.id
where bookings.event_id = :event_id
  and bookings.paid_at >= '2026-10-01 00:00+06'
  and bookings.paid_at < '2026-12-31 00:00+06'
  and booking_seats.released_at is null
group by booking_seats.section_id;
```

```
Planning Time: 0.684 ms
Execution Time: 72.086 ms
```

The query does not need the table `seats` any more.

### What I changed

1. I added `section_id` to `booking_seats`. It is saved when the seat is held. A seat never changes its section, so the
   value stays right.
2. The report also needs the total number of seats. That is a second query, which takes 73 ms. Both run at the same time.

The cost is one more column and one more foreign key check for each booked seat. The queries are in
`apps/api/src/modules/reports/reports.repository.ts`.

## Run it yourself

The TC-22 test creates the 200,000 bookings in its own temporary database, measures every report and counts the queries:

```bash
npm test -w api -- test/reports.performance.spec.ts --reporter=verbose
```
