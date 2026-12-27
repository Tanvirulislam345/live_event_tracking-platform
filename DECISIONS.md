# Decisions

## Part A: seat holds

### C1. What goes wrong if only the requested seats are locked?

Row E is empty. One customer asks for E-1 and E-2 while another asks for E-4 and E-5. The two requests
share no seat, so with seat locks neither one waits for the other. Each transaction reads the row
before the other commits, sees the other seats as free and passes the lonely seat check. Both holds
are saved and E-3 is left alone. I lock the whole row instead, which is one record in `seat_rows`. The
second request waits, reads the row again after the first commit and is refused. If a selection covers
more than one row, I lock the rows in id order so that two requests cannot block each other forever.

### D1. How does the database make a double sale impossible?

I use row locks and a constraint together. The lock on `seat_rows` makes requests for the same row run
one after another, which the lonely seat rule needs. The constraint is a partial unique index that
allows one active owner per seat, so PostgreSQL refuses a second owner even if I forget the lock
somewhere. I rejected the `SERIALIZABLE` isolation level. It would also be correct, but PostgreSQL
stops some transactions with a serialization error, so every caller needs retry code and a busy event
would cause the most retries.

### D2. Two free seats are left side by side and a customer wants one. Should the rule block them?

No, I allow it. In a free gap of exactly two seats, taking one always leaves the other one alone, so
the customer cannot choose better inside that gap. Blocking them would risk two empty seats to protect
one. I look at the gap and not at the whole event, because the gap is inside the row that is already
locked. The downside is that a customer can split a pair while other places are still free, which I
accept because it costs at most one seat. TC-02 and TC-03 still block since their free gaps have 8 and
12 seats.

## Part B: pricing and refunds

### C2. Why is money in a float risky? How are the fee and the VAT in TC-11 rounded?

A float cannot store most decimal numbers exactly. In JavaScript `1.005 * 100` gives
`100.49999999999999`, so rounding it gives 100 when the right answer is 101. One poisha is enough to
break the rule that the net prices add up to the subtotal minus the discount. It also makes the
webhook amount differ from the payable when the error falls next to a rounding limit. I store money
as whole poisha and percentages as whole basis points, so 2.5% is 250.

TC-11 by hand, starting from the subtotal of 4,488.00 and the group discount of 359.04:

| Step                 | Calculation                | Exact    | Rounded  |
| -------------------- | -------------------------- | -------- | -------- |
| After the discount   | 4,488.00 - 359.04          | 4,128.96 | 4,128.96 |
| Service fee          | 2.5% of 4,128.96           | 103.224  | 103.22   |
| VAT                  | 5% of (4,128.96 + 103.22)  | 211.609  | 211.61   |
| Total                | 4,128.96 + 103.22 + 211.61 | 4,443.79 | 4,443.79 |
| Payable in whole BDT | 4,443.79 rounded half up   | 4,443.79 | 4,444    |

The fee is between the limits of 40 and 150 BDT, so the limits do not change it.

## Part C: payments

### C3. The server saves the payment, then crashes before it answers and before it queues the ticket job. What happens?

1. The payment, the paid booking and the webhook event are saved in one transaction. The commit came
   before the crash, so nothing is lost.
2. The gateway gets no answer. It sends the event again with the same `event_id` and a new signature.
3. The server sees that this payment has already succeeded. It saves the second delivery in
   `webhook_events`, changes nothing else and answers 200, so the gateway stops.
4. The tickets are still missing because the job was never queued. The worker regularly looks for paid
   bookings without tickets and creates them.
5. The recovery and a normal job may run for the same booking. A unique rule allows one ticket per
   seat, so the second run adds nothing.

If the crash comes before the commit, PostgreSQL undoes everything and the next delivery does the
whole work.

### D3. The payment succeeds one minute after the hold expired. What happens?

If every seat is still free, the booking takes its seats back and is confirmed at the original price.
The customer sees that the payment came late but the booking is confirmed. If even one seat has a new
owner, the new owner keeps it and the whole payment is marked `REFUND_DUE`. The customer sees that the
hold ended, which seats are gone and that the full payment will be refunded. I do not confirm the
seats that are left, because someone who paid for four seats together may not want three. The lonely
seat rule is not checked again, since the selection already passed it when the hold was made.

### D4. Which booking states exist and what stops an illegal transition?

| From                  | Allowed next states                            |
| --------------------- | ---------------------------------------------- |
| `HELD`                | `PAID`, `EXPIRED`, `RELEASED`                  |
| `EXPIRED`             | `PAID`, only when D3 finds every seat free     |
| `PAID`                | `PARTIALLY_CANCELLED`, `CANCELLED`             |
| `PARTIALLY_CANCELLED` | `CANCELLED`                                    |
| `RELEASED`            | None. A payment that still arrives is refunded |
| `CANCELLED`           | None                                           |

One function changes the status and it refuses every move that is not in this table. Its `UPDATE` also
names the old status, so it changes nothing when another request was faster. The database adds two
rules of its own: a booking has a payment time exactly when it was paid, and one booking can have only
one successful payment. A failed payment is not a booking state, because the customer can try again
until the hold ends.

## Part D: live seat map

### D5. How does a customer find good seats on a small phone?

The price comes first. Tabs at the top show each section with its price and its free seats, and the map
shows only the chosen section, on a phone and on a desktop. A tab also counts the seats chosen in it,
so a choice in another section is not forgotten. Every seat is a 44 px button, so a long row scrolls
sideways while the row letter stays in place. The chosen seats, the total and the Hold button stay at
the bottom of the screen. Each state has its own icon and a spoken name, so nobody depends on the
colour. I also tried the whole hall on one phone screen and dropped it, because the 15 seats of a
SILVER row left only 18 px for each seat, which is hard to read and easy to tap wrong.

| Phone                                                                     | Desktop                                                                       |
| ------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| <img src="docs/seat-map-phone.png" alt="Seat map on a phone" width="240"> | <img src="docs/seat-map-desktop.png" alt="Seat map on a desktop" width="560"> |

### D6. A browser misses 20 messages while its network is down. How does it notice and how does it catch up?

Each event has a version number. Every seat change raises it by one in the same transaction and the
message carries the new number. The browser expects its own version plus one, so a higher number means
that something is missing and an older one is ignored. After a gap or a reconnect it loads the whole
seat map again, which contains the current version. The server also sends the version every 5 seconds,
because no later message would show the gap if the last one was lost. I rejected storing the missed
messages and sending them again, since that needs a history with a limit while the whole map has only
158 seats.

## Part F: reports

### C4. Why can page 5,000 of the booking list be slow even with an index? What did I do about it?

With `OFFSET` the database cannot jump to a page. For page 5,000 with 20 bookings each it walks through
99,980 index entries, looks up the customer of each one and throws them all away. In my measurement that
was 122,734 pages of memory and 75 ms, and it grows with every page. I use keyset pagination: the browser
sends the payment time and the id of the last booking it has, and the query continues right after it in an
index on event, payment time and id. Page 5,000 then reads 68 pages in 0.5 ms, the same as page 1. The id is
part of it because two bookings can have the same payment time. The price is that there is only a next and a
previous page and no jump to page 5,000, which I accept because the email search, the status and the dates
find a booking faster.

### D7. 20,000 people open the seat map in the same minute. What breaks first and what would I change?

That is 333 people per second. Sign-in breaks first, because checking a password is slow on purpose: one API server
managed 129 sign-ins per second on my computer. The seat map is next, since opening it loads the map twice. That makes
667 loads per second. One server reached about 1,000 when it did nothing else. Holds are not the first problem,
because the hall has only 158 seats and the database keeps them correct at any speed. I would change this, in this order:

1. **Run more API servers behind a load balancer.** This needs no code change, because the sign-in is in the cookie and
   Redis already passes seat changes to every server.
2. **Keep the seat map in Redis for each version.** Most visitors then get the same ready answer and PostgreSQL builds it
   once per change.
3. **Add a waiting room.** It lets people in a few hundred at a time, because 20,000 people cannot buy 158 seats anyway.
4. **Collect seat changes for a quarter of a second before sending them.** Without this, 100 changes in a second mean 2
   million messages to 20,000 open maps.
