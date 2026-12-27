# Answers

One command prints and checks every answer. It needs Docker, because it books B1 to B6 with the real services in its own
temporary database:

```bash
npm install
npm run answers
```

The code is in `apps/api/test/answers.spec.ts`.

## Q1. Payable of each booking

| Booking   | Payable (BDT) |
| --------- | ------------: |
| B1        |         7,508 |
| B2        |         7,808 |
| B3        |         3,623 |
| B4        |         4,117 |
| B5        |         7,910 |
| B6        |        20,444 |
| **Total** |    **51,410** |

## Q2. Revenue per business day in Asia/Dhaka

| Day         | Bookings | Revenue (BDT) |
| ----------- | -------- | ------------: |
| 30 Dec 2026 | B1       |         7,508 |
| 31 Dec 2026 | B2, B3   |        11,431 |
| 1 Jan 2027  | B4       |         4,117 |
| 10 Jan 2027 | B5, B6   |        28,354 |

Days without a booking have 0 revenue. **B2, B4 and B5** would be on the wrong day with UTC dates. Dhaka is 6 hours
ahead of UTC, so a payment at 18:00 UTC or later is already on the next day in Dhaka.

| Booking | Paid (UTC)        | Day in UTC  | Day in Dhaka |
| ------- | ----------------- | ----------- | ------------ |
| B2      | 30 Dec 2026 18:15 | 30 Dec 2026 | 31 Dec 2026  |
| B4      | 31 Dec 2026 18:00 | 31 Dec 2026 | 1 Jan 2027   |
| B5      | 9 Jan 2027 18:00  | 9 Jan 2027  | 10 Jan 2027  |

## Q3. Working for B5

D-5, D-6, D-7 (GOLD) and H-8 (SILVER) at 10 January 2027, 00:00 in Dhaka.

| Step            | Calculation                                                           | Result (BDT) |
| --------------- | --------------------------------------------------------------------- | -----------: |
| Gross           | 3 × 2,250 + 1,275                                                     |     8,025.00 |
| Early bird      | ended on 1 January                                                    |         0.00 |
| Subtotal        | 8,025.00 - 0.00                                                       |     8,025.00 |
| Group discount  | 8% of 8,025.00, exact                                                 |       642.00 |
| After discount  | 8,025.00 - 642.00                                                     |     7,383.00 |
| Service fee     | 2.5% of 7,383.00 = 184.575, rounded half-up to 184.58, limited to 150 |       150.00 |
| VAT             | 5% of (7,383.00 + 150.00), exact                                      |       376.65 |
| Before rounding | 7,383.00 + 150.00 + 376.65                                            |     7,909.65 |
| **Payable**     | rounded half-up to whole BDT                                          | **7,910.00** |

**Why not STAGE15?** The coupon works only before 10 January 2027, 00:00 in Dhaka. B5 was held exactly at that time, so
the coupon was already over. It would not win anyway. 15% is 1,203.75 BDT, but the coupon gives at most 600 BDT. The
group discount is 642 BDT and only the larger one counts.

## Q4. B2 cancels C-3 and C-4

**1,821.60 BDT** is refunded with the **50% tier**.

The event starts on 15 January 2027 at 13:00:00 UTC. The cancellation is 71 hours, 59 minutes and 59 seconds before
that. For 90% it must be at least 72 hours, so it is one second too late.

| Seat      | Price after early bird | Share of the group discount | Net price | Refund (50%) |
| --------- | ---------------------: | --------------------------: | --------: | -----------: |
| C-3       |               1,980.00 |                      158.40 |  1,821.60 |       910.80 |
| C-4       |               1,980.00 |                      158.40 |  1,821.60 |       910.80 |
| **Total** |                        |                             |           | **1,821.60** |

## Q5. Occupancy after Q4

| Section | Seats sold | Seats | Occupancy |
| ------- | ---------: | ----: | --------: |
| VIP     |          8 |    20 |    40.00% |
| GOLD    |          5 |    48 |    10.42% |
| SILVER  |          7 |    90 |     7.78% |

## Q6. Row C with single-seat customers

**4 seats**, for example **C-1, C-4, C-7 and C-10**. The free seats are then 2-3, 5-6, 8-9 and 11-12.

A gap means free seats side by side:

- Gap of 1: it can be sold, because that seat was already alone.
- Gap of 2: it is blocked, because one sale leaves the other seat alone.
- Gap of 3 or more: a seat at the end can be sold, because at least 2 seats stay together.

So the row is blocked only when every gap has exactly 2 seats.

**Why are 3 seats not enough?** 3 sold seats make at most 4 gaps. 4 gaps of 2 have 8 free seats, but 12 - 3 = 9 seats
are free. So one gap has 3 or more seats and one more seat can be sold. With 4 sold seats there are 8 free seats and
they fit in 4 gaps of 2.

The command also tries every order of sales with the real seat rule. It finds no blocked row with fewer than 4 sales.

## Q7. Signature of the second example

```
122db64ebf4ce33508c07469890222bfa31bc97269f8592d17cc77e9f5589b88
```

The same code gives the right signature for the first example in Appendix C (`webhook-signature.spec.ts`). You can check
it with OpenSSL:

```bash
printf '%s' '1798700300.{"event_id":"evt_1002","type":"payment.failed","payment_ref":"PAY-1002","amount":4060}' \
  | openssl dgst -sha256 -hmac whsec_fullstack_test
```
