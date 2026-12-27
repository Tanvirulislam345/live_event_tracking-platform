import { sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { users } from './users.js';
import { events, seats, sections } from './venue.js';

export const bookingStatus = pgEnum('booking_status', [
  'HELD',
  'EXPIRED',
  'RELEASED',
  'PAID',
  'PARTIALLY_CANCELLED',
  'CANCELLED',
]);

export type BookingStatus = (typeof bookingStatus.enumValues)[number];

/** A booking starts as a hold. Its price is fixed at that moment and never calculated again. */
export const bookings = pgTable(
  'bookings',
  {
    // A random id, so nobody can guess the address of another booking.
    id: uuid('id').primaryKey().defaultRandom(),
    eventId: integer('event_id')
      .notNull()
      .references(() => events.id),
    customerId: integer('customer_id')
      .notNull()
      .references(() => users.id),
    status: bookingStatus('status').notNull().default('HELD'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    paidAt: timestamp('paid_at', { withTimezone: true }),

    idempotencyKey: text('idempotency_key').notNull(),
    // Tells a real retry from a second, different request with the same key.
    requestFingerprint: text('request_fingerprint').notNull(),

    couponEntered: text('coupon_entered'),
    grossPoisha: integer('gross_poisha').notNull(),
    seatDiscountPoisha: integer('seat_discount_poisha').notNull(),
    seatPromotionNames: text('seat_promotion_names').array().notNull(),
    subtotalPoisha: integer('subtotal_poisha').notNull(),
    bookingDiscountPoisha: integer('booking_discount_poisha').notNull(),
    bookingPromotionName: text('booking_promotion_name'),
    serviceFeePoisha: integer('service_fee_poisha').notNull(),
    vatPoisha: integer('vat_poisha').notNull(),
    payablePoisha: integer('payable_poisha').notNull(),
  },
  (table) => [
    unique('bookings_customer_key_unique').on(table.customerId, table.idempotencyKey),
    index('bookings_event_id_index').on(table.eventId),
    // Checkpoint C4: the order of the booking list, so a page starts right after the last one.
    index('bookings_paid_index')
      .on(table.eventId, table.paidAt, table.id)
      .where(sql`${table.paidAt} is not null`),
    // The worker looks for ended holds every second, so it must not read all bookings.
    index('bookings_held_expires_at_index')
      .on(table.expiresAt)
      .where(sql`${table.status} = 'HELD'`),
    check('bookings_expires_after_creation', sql`${table.expiresAt} > ${table.createdAt}`),
    check(
      'bookings_subtotal_matches',
      sql`${table.subtotalPoisha} = ${table.grossPoisha} - ${table.seatDiscountPoisha}`,
    ),
    // Decision D4: no unpaid booking has a payment time and no paid booking is without one.
    check(
      'bookings_paid_at_matches_status',
      sql`(${table.paidAt} is not null) = (${table.status} in ('PAID', 'PARTIALLY_CANCELLED', 'CANCELLED'))`,
    ),
    check('bookings_payable_whole_bdt', sql`${table.payablePoisha} % 100 = 0`),
  ],
);

/** One seat of one booking. The booking owns the seat until `releasedAt` is set. */
export const bookingSeats = pgTable(
  'booking_seats',
  {
    id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
    bookingId: uuid('booking_id')
      .notNull()
      .references(() => bookings.id),
    seatId: integer('seat_id')
      .notNull()
      .references(() => seats.id),
    // Copied from the seat, so the report counts sold seats without reading every seat.
    sectionId: integer('section_id')
      .notNull()
      .references(() => sections.id),
    netPoisha: integer('net_poisha').notNull(),
    releasedAt: timestamp('released_at', { withTimezone: true }),
  },
  (table) => [
    // Decision D1: a seat can have only one owner at a time.
    uniqueIndex('booking_seats_one_owner')
      .on(table.seatId)
      .where(sql`${table.releasedAt} is null`),
    unique('booking_seats_booking_seat_unique').on(table.bookingId, table.seatId),
    check('booking_seats_net_not_negative', sql`${table.netPoisha} >= 0`),
  ],
);
