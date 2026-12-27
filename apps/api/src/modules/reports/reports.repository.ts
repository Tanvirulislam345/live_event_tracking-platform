import { and, asc, count, desc, eq, gte, isNotNull, isNull, like, lt, sql, sum } from 'drizzle-orm';
import type { PgColumn } from 'drizzle-orm/pg-core';
import type { Executor } from '../../database/database.js';
import {
  bookings,
  bookingSeats,
  payments,
  refunds,
  seatRows,
  seats,
  sections,
  users,
} from '../../database/schema/index.js';
import type { BookingCursor, BookingListInput, DateRange } from './report.schema.js';

export interface ReportScope extends DateRange {
  eventId: number;
  timeZone: string;
}

/** The moment when a day begins in the time zone of the event. */
function startOf(day: string, timeZone: string) {
  return sql`${day}::date::timestamp at time zone ${timeZone}`;
}

function isAfterStart(column: PgColumn, { from, timeZone }: ReportScope) {
  return gte(column, startOf(from, timeZone));
}

function isBeforeEnd(column: PgColumn, { to, timeZone }: ReportScope) {
  return lt(column, sql`(${to}::date + 1)::timestamp at time zone ${timeZone}`);
}

function isPaidInRange(scope: ReportScope) {
  return and(
    eq(bookings.eventId, scope.eventId),
    isAfterStart(bookings.paidAt, scope),
    isBeforeEnd(bookings.paidAt, scope),
  );
}

/** The calendar day of a moment in the time zone of the event, like "2026-12-31". */
function dayOf(column: PgColumn, { timeZone }: ReportScope) {
  return sql<string>`(${column} at time zone ${timeZone})::date`;
}

const FIRST_COLUMN = sql`1`;

/** Only days with sales. */
export function readSalesByDay(executor: Executor, scope: ReportScope) {
  return executor
    .select({
      date: dayOf(bookings.paidAt, scope),
      bookings: count(),
      revenuePoisha: sum(bookings.payablePoisha).mapWith(Number),
    })
    .from(bookings)
    .where(isPaidInRange(scope))
    .groupBy(FIRST_COLUMN);
}

/** Only days with refunds. The day is the one of the cancellation and not of the payment. */
export function readRefundsByDay(executor: Executor, scope: ReportScope) {
  return executor
    .select({
      date: dayOf(refunds.createdAt, scope),
      refundPoisha: sum(refunds.amountPoisha).mapWith(Number),
    })
    .from(refunds)
    .innerJoin(bookingSeats, eq(bookingSeats.id, refunds.bookingSeatId))
    .innerJoin(bookings, eq(bookings.id, bookingSeats.bookingId))
    .where(
      and(
        eq(bookings.eventId, scope.eventId),
        isAfterStart(refunds.createdAt, scope),
        isBeforeEnd(refunds.createdAt, scope),
      ),
    )
    .groupBy(FIRST_COLUMN);
}

export function readSectionSizes(executor: Executor, eventId: number) {
  return executor
    .select({ id: sections.id, name: sections.name, totalSeats: count() })
    .from(sections)
    .innerJoin(seatRows, eq(seatRows.sectionId, sections.id))
    .innerJoin(seats, eq(seats.rowId, seatRows.id))
    .where(eq(sections.eventId, eventId))
    .groupBy(sections.id)
    .orderBy(asc(sections.position));
}

/** Seats paid in the range that were not cancelled later. */
export function readSoldSeatsBySection(executor: Executor, scope: ReportScope) {
  return executor
    .select({ sectionId: bookingSeats.sectionId, soldSeats: count() })
    .from(bookings)
    .innerJoin(bookingSeats, eq(bookingSeats.bookingId, bookings.id))
    .where(and(isPaidInRange(scope), isNull(bookingSeats.releasedAt)))
    .groupBy(bookingSeats.sectionId);
}

/**
 * Checkpoint C4: the bookings after the cursor, newest first. The cursor replaces the end of the
 * range. With both conditions PostgreSQL would start at the end of the range and walk to the cursor.
 */
export function readPaidBookings(
  executor: Executor,
  scope: ReportScope,
  { email, status, cursor, limit }: Pick<BookingListInput, 'email' | 'status' | 'cursor' | 'limit'>,
) {
  return executor
    .select({
      id: bookings.id,
      paidAt: sql`${bookings.paidAt}`.mapWith(bookings.paidAt),
      status: bookings.status,
      customerEmail: users.email,
      payablePoisha: bookings.payablePoisha,
    })
    .from(bookings)
    .innerJoin(users, eq(users.id, bookings.customerId))
    .where(
      and(
        eq(bookings.eventId, scope.eventId),
        isAfterStart(bookings.paidAt, scope),
        cursor ? isAfterCursor(cursor) : isBeforeEnd(bookings.paidAt, scope),
        status && eq(bookings.status, status),
        email ? like(users.email, `%${escapeLike(email)}%`) : undefined,
      ),
    )
    .orderBy(desc(bookings.paidAt), desc(bookings.id))
    .limit(limit);
}

/** Money that did not confirm a booking, newest first. `problem` holds the reason. */
export function readPaymentProblems(executor: Executor, eventId: number, limit: number) {
  return executor
    .select({
      id: payments.id,
      status: payments.status,
      problem: payments.problem,
      startedAt: payments.createdAt,
      customerEmail: users.email,
      payablePoisha: bookings.payablePoisha,
    })
    .from(payments)
    .innerJoin(bookings, eq(bookings.id, payments.bookingId))
    .innerJoin(users, eq(users.id, bookings.customerId))
    .where(and(eq(bookings.eventId, eventId), isNotNull(payments.problem)))
    .orderBy(desc(payments.id))
    .limit(limit);
}

/** Compares time and id together, because two bookings can have the same payment time. */
function isAfterCursor({ paidAt, id }: BookingCursor) {
  return sql`(${bookings.paidAt}, ${bookings.id}) < (${paidAt.toISOString()}::timestamptz, ${id}::uuid)`;
}

/** Searches for a real "_" or "%". Without the backslash LIKE reads them as "anything". */
function escapeLike(text: string): string {
  return text.replace(/[\\%_]/g, '\\$&');
}
