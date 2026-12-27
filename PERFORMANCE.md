# Performance

Part F asks for every report in under 300 ms with 200,000 paid bookings. The large test event has 200,000 bookings,
480,000 booked seats, 581,300 seats in the hall and 40,000 customers.

Measured with PostgreSQL 18 in Docker with its default settings on an Intel i5-12400. Each time is the middle one of 7
runs. The range covers all 200,000 bookings, which is the slowest case. "One process" switches the parallel workers of
PostgreSQL off, because a small or busy server does not have them.

| Query                               | Before | After  | Before, one process | After, one process |
| ----------------------------------- | ------ | ------ | ------------------- | ------------------ |
| Seats sold and occupancy by section | 212 ms | 69 ms  | 566 ms              | 198 ms             |
| Booking list, page 5,000            | 63 ms  | 0.5 ms |                     |                    |
| Booking list, page 1                | 42 ms  | 0.5 ms |                     |                    |
| Revenue by day                      | 79 ms  | 79 ms  | 77 ms               | 77 ms              |
| Refunds by day                      | 34 ms  | 34 ms  | 68 ms               | 68 ms              |

The "after" time of the sections is the slower one of two queries that run at the same moment. The other one counts all
seats of the hall in 67 ms (174 ms with one process).

## The slowest query: seats sold by section

### Before

```sql
select sec.name, count(*) total_seats, count(b.id) sold_seats
from sections sec
join seat_rows sr on sr.section_id = sec.id
join seats s on s.row_id = sr.id
left join booking_seats bs on bs.seat_id = s.id and bs.released_at is null
left join bookings b on b.id = bs.booking_id and b.event_id = 1
  and b.paid_at >= '2026-09-30 18:00Z' and b.paid_at < '2026-12-30 18:00Z'
where sec.event_id = 1
group by sec.id
order by sec.position;
```

```
Sort (actual time=206.596..211.981 rows=4.00 loops=1)
  Sort Key: sec."position"
  ->  Finalize GroupAggregate (actual time=206.585..211.972 rows=4.00 loops=1)
        Group Key: sec.id
        ->  Gather Merge (actual time=206.576..211.963 rows=12.00 loops=1)
              Workers Planned: 2
              Workers Launched: 2
              ->  Sort (actual time=195.231..195.242 rows=4.00 loops=3)
                    Sort Key: sec.id
                    ->  Partial HashAggregate (actual time=195.204..195.214 rows=4.00 loops=3)
                          Group Key: sec.id
                          ->  Hash Join (actual time=101.873..178.680 rows=193766.67 loops=3)
                                Hash Cond: (sr.section_id = sec.id)
                                ->  Hash Join (actual time=101.850..159.327 rows=193766.67 loops=3)
                                      Hash Cond: (s.row_id = sr.id)
                                      ->  Parallel Hash Right Join (actual time=100.973..137.783 rows=193766.67 loops=3)
                                            Hash Cond: (bs.seat_id = s.id)
                                            ->  Parallel Hash Left Join (actual time=18.987..49.976 rows=156491.00 loops=3)
                                                  Hash Cond: (bs.booking_id = b.id)
                                                  ->  Parallel Seq Scan on booking_seats bs (actual time=0.006..9.595 rows=156491.00 loops=3)
                                                        Filter: (released_at IS NULL)
                                                        Rows Removed by Filter: 3509
                                                  ->  Parallel Hash (actual time=18.658..18.659 rows=66666.67 loops=3)
                                                        ->  Parallel Seq Scan on bookings b (actual time=0.113..8.784 rows=66666.67 loops=3)
                                                              Filter: ((paid_at >= '2026-09-30 18:00:00+00') AND (paid_at < '2026-12-30 18:00:00+00') AND (event_id = 1))
                                            ->  Parallel Hash (actual time=30.751..30.752 rows=193766.67 loops=3)
                                                  ->  Parallel Seq Scan on seats s (actual time=0.004..10.813 rows=193766.67 loops=3)
                                      ->  Hash (actual time=0.852..0.852 rows=5813.00 loops=3)
                                            ->  Seq Scan on seat_rows sr (actual time=0.006..0.349 rows=5813.00 loops=3)
                                ->  Hash (actual time=0.014..0.019 rows=4.00 loops=3)
                                      ->  Seq Scan on sections sec (actual time=0.008..0.009 rows=4.00 loops=3)
                                            Filter: (event_id = 1)
Planning Time: 0.658 ms
Execution Time: 212.147 ms
```

The section of a sold seat was only known through `seats` and `seat_rows`. PostgreSQL had to build a hash table of all
581,300 seats. It did not fit into the 4 MB of `work_mem`, so it was split into 4 batches and written to disk.

### After

```sql
select bs.section_id, count(*)
from bookings b
join booking_seats bs on bs.booking_id = b.id
where b.event_id = 1 and b.paid_at >= '2026-09-30 18:00Z' and b.paid_at < '2026-12-30 18:00Z'
  and bs.released_at is null
group by bs.section_id;
```

```
Finalize GroupAggregate (actual time=66.359..68.793 rows=4.00 loops=1)
  Group Key: booking_seats.section_id
  ->  Gather Merge (actual time=66.354..68.786 rows=12.00 loops=1)
        Workers Planned: 2
        Workers Launched: 2
        ->  Sort (actual time=63.600..63.602 rows=4.00 loops=3)
              Sort Key: booking_seats.section_id
              ->  Partial HashAggregate (actual time=63.568..63.571 rows=4.00 loops=3)
                    Group Key: booking_seats.section_id
                    ->  Parallel Hash Join (actual time=19.944..51.158 rows=156491.00 loops=3)
                          Hash Cond: (booking_seats.booking_id = bookings.id)
                          ->  Parallel Seq Scan on booking_seats (actual time=0.021..9.913 rows=156491.00 loops=3)
                                Filter: (released_at IS NULL)
                                Rows Removed by Filter: 3509
                          ->  Parallel Hash (actual time=19.568..19.569 rows=66666.67 loops=3)
                                ->  Parallel Seq Scan on bookings (actual time=0.081..9.371 rows=66666.67 loops=3)
                                      Filter: ((paid_at >= '2026-09-30 18:00:00+00') AND (paid_at < '2026-12-30 18:00:00+00') AND (event_id = 1))
Planning Time: 0.245 ms
Execution Time: 68.865 ms
```

### What changed

1. `booking_seats` has its own `section_id`, copied from the seat when the hold is made. A seat never changes its
   section, so the copy cannot become wrong. The query no longer touches `seats` and nothing is written to disk.
2. The total number of seats is a second query. Both run at the same time on two connections.

The cost is 4 more bytes and one more foreign key check for each booked seat.

## The booking list

### Before: page 5,000 with OFFSET

Even with the new index the query has to walk through every earlier booking:

```
Limit (actual time=74.622..74.632 rows=21.00 loops=1)
  ->  Nested Loop (actual time=0.412..71.592 rows=100001.00 loops=1)
        ->  Index Scan Backward using bookings_paid_index on bookings b (actual time=0.018..9.410 rows=100001.00 loops=1)
              Index Cond: ((event_id = 1) AND (paid_at >= '2026-09-30 18:00:00+00') AND (paid_at < '2026-12-30 18:00:00+00'))
        ->  Memoize (actual time=0.000..0.000 rows=1.00 loops=100001)
              ->  Index Scan using users_pkey on users u (actual time=0.001..0.001 rows=1.00 loops=40000)
                    Index Cond: (id = b.customer_id)
Planning Time: 0.259 ms
Execution Time: 74.916 ms
```

### After: page 5,000 with a cursor

```
Limit (actual time=0.396..0.424 rows=21.00 loops=1)
  ->  Nested Loop (actual time=0.396..0.422 rows=21.00 loops=1)
        ->  Index Scan Backward using bookings_paid_index on bookings (actual time=0.010..0.013 rows=21.00 loops=1)
              Index Cond: ((event_id = 1) AND (paid_at >= '2026-09-30 18:00:00+00') AND (ROW(paid_at, id) < ROW('2026-11-14 18:12:57.6+00', '735d7186-0a49-41a8-81cc-45247e1f36a0'::uuid)))
        ->  Memoize (actual time=0.019..0.019 rows=1.00 loops=21)
              ->  Index Scan using users_pkey on users (actual time=0.001..0.001 rows=1.00 loops=21)
                    Index Cond: (id = bookings.customer_id)
Planning Time: 0.205 ms
Execution Time: 0.492 ms
```

| Page  | OFFSET, no index | OFFSET with index | Cursor with index |
| ----- | ---------------- | ----------------- | ----------------- |
| 1     | 41.5 ms          | 0.5 ms            | 0.5 ms            |
| 100   | 46.2 ms          | 3.4 ms            | 0.6 ms            |
| 5,000 | 62.9 ms          | 74.9 ms           | 0.5 ms            |

1. The index `bookings_paid_index` on `(event_id, paid_at, id)` has the order of the list, so nothing is sorted.
2. The query continues after the last booking of the page before. Checkpoint C4 in `DECISIONS.md` explains it.
3. The cursor replaces the end of the date range. My first version had both conditions. PostgreSQL then started at the
   end of the range and walked to the cursor, which read 714 index pages in the middle of the list instead of 4.

## What I left as it is

- **Revenue by day** reads all 200,000 bookings when the range covers all of them, so an index cannot help. A shorter
  range uses `bookings_paid_index`. With millions of bookings I would keep a table with one row per day.
- **Email search** looks for a part of the address, which reads all 40,000 customers in about 3 ms. With millions of
  customers I would add a trigram index.

## Number of SQL queries

Every report above sends 3 queries, for 10 rows and for 100 rows, for 1 day and for 91 days: one checks that the event
belongs to the organizer and two read the numbers. The list of payment problems sends 2. The seats of a whole page of bookings are read with one query.

## Run it yourself

The TC-22 test creates the 200,000 bookings in its own temporary database, measures every report and counts the queries:

```bash
npm test -w api -- test/reports.performance.spec.ts --reporter=verbose
```
