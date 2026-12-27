import { sql } from 'drizzle-orm';
import {
  bigint,
  check,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { bookings } from './bookings.js';

export const paymentStatus = pgEnum('payment_status', [
  'PENDING',
  'FAILED',
  'SUCCEEDED',
  'AMOUNT_MISMATCH',
  'REFUND_DUE',
]);

export type PaymentStatus = (typeof paymentStatus.enumValues)[number];

/** One try to pay for a booking. After a failure the customer can start another one. */
export const payments = pgTable(
  'payments',
  {
    id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
    bookingId: uuid('booking_id')
      .notNull()
      .references(() => bookings.id),
    // The name of this payment at the gateway.
    reference: text('reference').notNull().unique(),
    status: paymentStatus('status').notNull().default('PENDING'),
    // Tells the organizer and the customer why the money did not confirm the booking.
    problem: text('problem'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
  },
  (table) => [
    index('payments_booking_id_index').on(table.bookingId),
    uniqueIndex('payments_one_pending')
      .on(table.bookingId)
      .where(sql`${table.status} = 'PENDING'`),
    uniqueIndex('payments_one_succeeded')
      .on(table.bookingId)
      .where(sql`${table.status} = 'SUCCEEDED'`),
    // Holds only the few payments with a problem, so the dashboard does not read all payments.
    index('payments_problem_index')
      .on(table.id)
      .where(sql`${table.problem} is not null`),
    check(
      'payments_problem_matches_status',
      sql`(${table.problem} is not null) = (${table.status} in ('AMOUNT_MISMATCH', 'REFUND_DUE'))`,
    ),
  ],
);

export const webhookOutcome = pgEnum('webhook_outcome', [
  'CONFIRMED',
  'REFUND_DUE',
  'AMOUNT_MISMATCH',
  'FAILED',
  'NO_CHANGE',
  'UNKNOWN_PAYMENT',
]);

export type WebhookOutcome = (typeof webhookOutcome.enumValues)[number];

/** Every delivery with a valid signature, also repeated ones. Rows are only added, never deleted. */
export const webhookEvents = pgTable(
  'webhook_events',
  {
    id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
    // Not unique, because the gateway may deliver one event several times.
    eventId: text('event_id').notNull(),
    type: text('type').notNull(),
    // Not a foreign key, so an event for an unknown payment is kept too.
    paymentReference: text('payment_reference').notNull(),
    amountBdt: bigint('amount_bdt', { mode: 'number' }).notNull(),
    rawBody: text('raw_body').notNull(),
    receivedAt: timestamp('received_at', { withTimezone: true }).notNull(),
    outcome: webhookOutcome('outcome').notNull(),
  },
  (table) => [
    index('webhook_events_event_id_index').on(table.eventId),
    index('webhook_events_payment_reference_index').on(table.paymentReference),
  ],
);
