import { sql } from 'drizzle-orm';
import { check, integer, pgTable, timestamp } from 'drizzle-orm/pg-core';
import { bookingSeats } from './bookings.js';

/** The refund of one cancelled seat. A late cancellation is saved too, with an amount of 0. */
export const refunds = pgTable(
  'refunds',
  {
    id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
    // Unique: whatever happens, one booked seat is refunded once.
    bookingSeatId: integer('booking_seat_id')
      .notNull()
      .unique()
      .references(() => bookingSeats.id),
    // The percentage of that moment, so a later change of the tiers does not hide the reason.
    refundBps: integer('refund_bps').notNull(),
    amountPoisha: integer('amount_poisha').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
  },
  (table) => [
    check('refunds_bps_range', sql`${table.refundBps} between 0 and 10000`),
    check('refunds_amount_not_negative', sql`${table.amountPoisha} >= 0`),
  ],
);
