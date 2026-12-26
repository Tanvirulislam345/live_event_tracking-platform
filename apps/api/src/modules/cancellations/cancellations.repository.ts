import { and, asc, eq, inArray, isNull } from 'drizzle-orm';
import type { Executor, Transaction } from '../../database/database.js';
import {
  bookings,
  bookingSeats,
  events,
  refunds,
  refundTiers,
  seatRows,
  seats,
} from '../../database/schema/index.js';
import { formatSeatLabel } from '../holds/seat-label.js';

/** Returns nothing for the booking of another customer, so it looks like it does not exist. */
export async function findOwnBooking(executor: Executor, customerId: number, bookingId: string) {
  const [booking] = await executor
    .select({
      id: bookings.id,
      status: bookings.status,
      eventId: events.id,
      eventStartsAt: events.startsAt,
    })
    .from(bookings)
    .innerJoin(events, eq(events.id, bookings.eventId))
    .where(and(eq(bookings.id, bookingId), eq(bookings.customerId, customerId)));

  return booking;
}

export async function readBookedSeats(executor: Executor, bookingId: string) {
  const found = await executor
    .select({
      bookingSeatId: bookingSeats.id,
      row: seatRows.label,
      number: seats.number,
      netPoisha: bookingSeats.netPoisha,
      releasedAt: bookingSeats.releasedAt,
    })
    .from(bookingSeats)
    .innerJoin(seats, eq(seats.id, bookingSeats.seatId))
    .innerJoin(seatRows, eq(seatRows.id, seats.rowId))
    .where(eq(bookingSeats.bookingId, bookingId))
    .orderBy(asc(seatRows.position), asc(seats.number));

  return found.map(({ row, number, releasedAt, ...seat }) => ({
    ...seat,
    label: formatSeatLabel(row, number),
    isCancelled: releasedAt !== null,
  }));
}

export function readRefundTiers(executor: Executor, eventId: number) {
  return executor
    .select({ minHoursBefore: refundTiers.minHoursBefore, refundBps: refundTiers.refundBps })
    .from(refundTiers)
    .where(eq(refundTiers.eventId, eventId));
}

export async function insertRefunds(tx: Transaction, values: (typeof refunds.$inferInsert)[]) {
  await tx.insert(refunds).values(values);
}

/** Puts the seats back on sale. */
export async function releaseSeats(tx: Transaction, bookingSeatIds: number[], at: Date) {
  await tx
    .update(bookingSeats)
    .set({ releasedAt: at })
    .where(inArray(bookingSeats.id, bookingSeatIds));
}

export function countRemainingSeats(tx: Transaction, bookingId: string): Promise<number> {
  return tx.$count(
    bookingSeats,
    and(eq(bookingSeats.bookingId, bookingId), isNull(bookingSeats.releasedAt)),
  );
}
