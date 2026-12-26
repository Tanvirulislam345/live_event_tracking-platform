import { sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
} from 'drizzle-orm/pg-core';
import { events, sections } from './venue.js';

/** SEAT lowers the price of single seats. BOOKING lowers the subtotal. Only one BOOKING applies. */
export const promotionScope = pgEnum('promotion_scope', ['SEAT', 'BOOKING']);

/** An empty condition column means "no such condition". */
export const promotions = pgTable(
  'promotions',
  {
    id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
    eventId: integer('event_id')
      .notNull()
      .references(() => events.id),
    name: text('name').notNull(),
    scope: promotionScope('scope').notNull(),
    discountBps: integer('discount_bps').notNull(),
    // When two booking discounts are equal, the lower number wins.
    priority: integer('priority').notNull(),
    // The promotion is valid before this moment, not at it.
    endsAt: timestamp('ends_at', { withTimezone: true }),
    couponCode: text('coupon_code'),
    minSeats: integer('min_seats'),
    minSubtotalPoisha: integer('min_subtotal_poisha'),
    maxDiscountPoisha: integer('max_discount_poisha'),
  },
  (table) => [
    unique('promotions_event_priority_unique').on(table.eventId, table.priority),
    unique('promotions_event_coupon_unique').on(table.eventId, table.couponCode),
    check('promotions_discount_bps_range', sql`${table.discountBps} between 1 and 10000`),
    // These conditions describe a whole booking, so a SEAT promotion cannot use them.
    check(
      'promotions_seat_scope_conditions',
      sql`${table.scope} = 'BOOKING' or num_nonnulls(${table.couponCode}, ${table.minSeats}, ${table.minSubtotalPoisha}, ${table.maxDiscountPoisha}) = 0`,
    ),
  ],
);

/** The sections in which a SEAT promotion applies. */
export const promotionSections = pgTable(
  'promotion_sections',
  {
    promotionId: integer('promotion_id')
      .notNull()
      .references(() => promotions.id),
    sectionId: integer('section_id')
      .notNull()
      .references(() => sections.id),
  },
  (table) => [
    primaryKey({ columns: [table.promotionId, table.sectionId] }),
    index('promotion_sections_section_id_index').on(table.sectionId),
  ],
);
