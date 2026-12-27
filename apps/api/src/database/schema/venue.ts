import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  foreignKey,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  unique,
} from 'drizzle-orm/pg-core';
import { users } from './users.js';

/**
 * Money is stored in poisha (1 BDT = 100 poisha).
 * Percentages are stored in basis points (1% = 100 bps, so 2.5% = 250 bps).
 * Both stay whole numbers, so no calculation ever needs a float.
 */
export const events = pgTable(
  'events',
  {
    id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
    slug: text('slug').notNull().unique(),
    name: text('name').notNull(),
    organizerId: integer('organizer_id')
      .notNull()
      .references(() => users.id),
    startsAt: timestamp('starts_at', { withTimezone: true }).notNull(),
    timeZone: text('time_zone').notNull(),
    maxSeatsPerBooking: integer('max_seats_per_booking').notNull(),
    holdMinutes: integer('hold_minutes').notNull(),
    serviceFeeBps: integer('service_fee_bps').notNull(),
    serviceFeeMinPoisha: integer('service_fee_min_poisha').notNull(),
    serviceFeeMaxPoisha: integer('service_fee_max_poisha').notNull(),
    vatBps: integer('vat_bps').notNull(),
    // Decision D6: goes up by one with every seat change, so a browser notices a missed message.
    seatMapVersion: integer('seat_map_version').notNull().default(0),
    // Customers cannot see or book a hidden event. The large test event is one.
    isHidden: boolean('is_hidden').notNull().default(false),
  },
  (table) => [
    index('events_organizer_id_index').on(table.organizerId),
    check('events_max_seats_positive', sql`${table.maxSeatsPerBooking} > 0`),
    check('events_hold_minutes_positive', sql`${table.holdMinutes} > 0`),
    check('events_service_fee_bps_range', sql`${table.serviceFeeBps} between 0 and 10000`),
    check(
      'events_service_fee_limits',
      sql`0 <= ${table.serviceFeeMinPoisha} and ${table.serviceFeeMinPoisha} <= ${table.serviceFeeMaxPoisha}`,
    ),
    check('events_vat_bps_range', sql`${table.vatBps} between 0 and 10000`),
  ],
);

export const sections = pgTable(
  'sections',
  {
    id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
    eventId: integer('event_id')
      .notNull()
      .references(() => events.id),
    name: text('name').notNull(),
    pricePoisha: integer('price_poisha').notNull(),
    position: integer('position').notNull(),
  },
  (table) => [
    unique('sections_event_name_unique').on(table.eventId, table.name),
    // Lets seat_rows prove that its section belongs to the same event.
    unique('sections_id_event_unique').on(table.id, table.eventId),
    check('sections_price_not_negative', sql`${table.pricePoisha} >= 0`),
  ],
);

export const seatRows = pgTable(
  'seat_rows',
  {
    id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
    eventId: integer('event_id').notNull(),
    sectionId: integer('section_id').notNull(),
    label: text('label').notNull(),
    position: integer('position').notNull(),
  },
  (table) => [
    foreignKey({
      name: 'seat_rows_section_event_fk',
      columns: [table.sectionId, table.eventId],
      foreignColumns: [sections.id, sections.eventId],
    }),
    // A seat is called "C-7", so one event cannot have two rows named C.
    unique('seat_rows_event_label_unique').on(table.eventId, table.label),
    index('seat_rows_section_id_index').on(table.sectionId),
  ],
);

export const seats = pgTable(
  'seats',
  {
    id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
    rowId: integer('row_id')
      .notNull()
      .references(() => seatRows.id),
    number: integer('number').notNull(),
  },
  (table) => [
    unique('seats_row_number_unique').on(table.rowId, table.number),
    check('seats_number_positive', sql`${table.number} > 0`),
  ],
);

/** The refund for a cancellation made at least `minHoursBefore` hours before the event. */
export const refundTiers = pgTable(
  'refund_tiers',
  {
    id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
    eventId: integer('event_id')
      .notNull()
      .references(() => events.id),
    minHoursBefore: integer('min_hours_before').notNull(),
    refundBps: integer('refund_bps').notNull(),
  },
  (table) => [
    unique('refund_tiers_event_hours_unique').on(table.eventId, table.minHoursBefore),
    check('refund_tiers_hours_not_negative', sql`${table.minHoursBefore} >= 0`),
    check('refund_tiers_bps_range', sql`${table.refundBps} between 0 and 10000`),
  ],
);
