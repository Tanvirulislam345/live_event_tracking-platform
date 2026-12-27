# Decisions

## Part A: seat holds

### C1. What goes wrong if only the requested seats are locked?

The two requests want different seats, so they do not wait for each other. Both read row E while it is empty. Both pass
the lonely seat check and both are saved. Now E-3 is alone. I lock the whole row instead, which is one record in
`seat_rows`. The second request waits, reads the row again and is refused. If a selection has more than one row, I lock
the rows in id order, so two requests cannot block each other forever.

### D1. How does the database make a double sale impossible?

I use a row lock and a constraint. The lock on `seat_rows` makes requests for the same row run one by one. The
constraint is a unique index that allows only one active owner for each seat. If I forget the lock somewhere, PostgreSQL
still refuses the second owner. I did not choose the `SERIALIZABLE` isolation level. It is also safe, but some
transactions fail and must run again, so I would need retry code.

### D2. Two free seats are left side by side and a customer wants one. Should the rule block them?

No, I allow it. If only two free seats are side by side, taking one always leaves the other alone. The customer has no
better choice there. If I block it, both seats may stay empty. The bad side is that a pair can be split while other
seats are still free, but this costs only one seat. TC-02 and TC-03 are still blocked, because their gaps have 8 and 12
free seats.

## Part B: pricing and refunds

### C2. Why is money in a float risky? How are the fee and the VAT in TC-11 rounded?

A float cannot store most decimal numbers exactly. In JavaScript `1.005 * 100` gives `100.49999999999999`. It rounds to
100, but the right answer is 101. One wrong poisha is a real problem here, because the net prices must add up exactly
and the webhook amount must match the payable. So I store money as whole poisha. I store percentages as whole numbers
too, so 2.5% is 250.

This is TC-11 by hand:

| Step                 | Calculation                | Exact    | Rounded  |
| -------------------- | -------------------------- | -------- | -------- |
| After the discount   | 4,488.00 - 359.04          | 4,128.96 | 4,128.96 |
| Service fee          | 2.5% of 4,128.96           | 103.224  | 103.22   |
| VAT                  | 5% of (4,128.96 + 103.22)  | 211.609  | 211.61   |
| Total                | 4,128.96 + 103.22 + 211.61 | 4,443.79 | 4,443.79 |
| Payable in whole BDT | 4,443.79 rounded half up   | 4,443.79 | 4,444    |

The fee is between 40 and 150 BDT, so the limits change nothing.

## Part C: payments

### C3. The server saves the payment, then crashes before it answers and before it queues the ticket job. What happens?

1. The payment, the paid booking and the webhook event were saved together in one transaction. So nothing is lost.
2. The gateway got no answer. It sends the same event again with a new signature.
3. The server sees that this payment is already counted. It saves the new delivery, changes nothing else and answers
   `200`. The gateway stops.
4. The ticket job was never queued, so there are no tickets yet. The worker looks for paid bookings without tickets when
   it starts and every 30 seconds. It creates them.
5. If two jobs run for one booking, there is still one ticket for each seat, because the database has a unique rule for
   it.

If the server crashes before the save, PostgreSQL undoes everything. Then the next delivery does all the work.

### D3. The payment succeeds one minute after the hold expired. What happens?

If all seats are still free, the booking gets them back and is confirmed at the same price. The customer sees that the
payment came late but the seats are theirs. If someone else has even one of the seats, the new owner keeps it and the
full payment is marked `REFUND_DUE`. The customer sees which seats are gone and that all the money will come back. I do
not confirm only the seats that are left, because a person who paid for four seats together may not want three.

### D4. Which booking states exist and what stops an illegal transition?

| From                  | Allowed next states                            |
| --------------------- | ---------------------------------------------- |
| `HELD`                | `PAID`, `EXPIRED`, `RELEASED`                  |
| `EXPIRED`             | `PAID`, only when D3 finds every seat free     |
| `PAID`                | `PARTIALLY_CANCELLED`, `CANCELLED`             |
| `PARTIALLY_CANCELLED` | `CANCELLED`                                    |
| `RELEASED`            | None. A payment that still arrives is refunded |
| `CANCELLED`           | None                                           |

Only one function changes the status and it refuses every move that is not in this table. Its `UPDATE` also checks the
old status, so if another request was faster, nothing changes. The database has rules too. A booking has a payment time
only if it was paid and it can have only one successful payment. A failed payment is not a booking state, because the
customer can try again until the hold ends.

## Part D: live seat map

### D5. How does a customer find good seats on a small phone?

I put the price first. The tabs at the top show each section with its price and free seats, so the customer picks a
price and sees only those seats. Each seat is a 44 px button that is easy to tap and a long row scrolls sideways. The
chosen seats, the total and the Hold button stay at the bottom of the screen. Every seat state has its own icon and a
name for screen readers, so colour is not the only sign. I tried to show the whole hall on one phone screen, but I
dropped it because each seat was only 18 px wide.

| Phone                                                                     | Desktop                                                                       |
| ------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| <img src="docs/seat-map-phone.png" alt="Seat map on a phone" width="240"> | <img src="docs/seat-map-desktop.png" alt="Seat map on a desktop" width="560"> |

### D6. A browser misses 20 messages while its network is down. How does it notice and how does it catch up?

Each event has a version number. Every seat change adds one to it and the message carries the new number. If the browser
has version 5 and gets version 26, it knows that it missed something. Then it loads the whole seat map again, like after
every reconnect. The server also sends the current version every 5 seconds, so the browser notices even if the last
message was lost. I did not store old messages to send them again, because the whole map has only 158 seats and loading
it is simpler.

## Part F: reports

### C4. Why can page 5,000 of the booking list be slow even with an index? What did I do about it?

With `OFFSET` the database cannot jump to page 5,000. With 20 bookings on a page it must read 99,980 bookings first and
throw them away. This took 75 ms in my test and later pages take longer. I use a cursor instead. The browser sends the
payment time and the id of the last booking it has. The query starts right after it with the help of an index. Page
5,000 then takes 0.5 ms, the same as page 1. I need the id because two bookings can have the same payment time. The bad
side is that there are only next and previous buttons and no jump to a page number.

### D7. 20,000 people open the seat map in the same minute. What breaks first and what would I change?

That is about 333 people per second. Sign-in breaks first, because checking a password is slow on purpose and one server
did only 129 sign-ins per second on my computer. The seat map is next. Each visitor loads it twice, so it needs 667
loads per second. One server reached about 1,000 when it did nothing else. I would change these things in this order:

1. **More API servers behind a load balancer.** The code can already do this.
2. **Keep the seat map in Redis.** Then PostgreSQL builds it only once for each change.
3. **Add a waiting room.** 20,000 people cannot buy 158 seats, so I let in a few hundred at a time.
4. **Send seat changes in small groups.** 100 changes in one second to 20,000 people are 2 million messages.
