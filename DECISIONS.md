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
