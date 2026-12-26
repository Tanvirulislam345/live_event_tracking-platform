import { and, asc, eq, inArray, isNull } from 'drizzle-orm';
import type { Executor, Transaction } from '../../database/database.js';
import {
  bookings,
  bookingSeats,
  events,
  seatRows,
  seats,
  sections,
} from '../../database/schema/index.js';
import type { PricedBooking, SeatToPrice } from '../pricing/price-booking.js';
import { changeBookingStatus } from '../bookings/booking-status.js';
import type { SeatOwner } from './seat-availability.js';
import { formatSeatLabel } from './seat-label.js';

export type Event = typeof events.$inferSelect;

export interface SeatWithOwner extends SeatToPrice {
  label: string;
  rowId: number;
  /** The booking that owns the seat, even if its hold has already expired. */
  owner: SeatOwner | null;
}

export async function findEventBySlug(
  executor: Executor,
  slug: string,
): Promise<Event | undefined> {
  const [event] = await executor.select().from(events).where(eq(events.slug, slug));
  return event;
}

/**
 * Checkpoint C1: locks whole rows, not single seats. Other requests for these rows wait here.
 * The fixed order means that two requests can never wait for each other.
 */
export async function lockRowsByLabel(tx: Transaction, eventId: number, rowLabels: string[]) {
  await tx
    .select({ id: seatRows.id })
    .from(seatRows)
    .where(and(eq(seatRows.eventId, eventId), inArray(seatRows.label, rowLabels)))
    .orderBy(asc(seatRows.id))
    .for('update');
}

/** The same lock for the rows of an existing booking. */
export async function lockRowsOfBooking(tx: Transaction, bookingId: string) {
  const rowIds = tx
    .select({ id: seats.rowId })
    .from(bookingSeats)
    .innerJoin(seats, eq(seats.id, bookingSeats.seatId))
    .where(eq(bookingSeats.bookingId, bookingId));

  await tx
    .select({ id: seatRows.id })
    .from(seatRows)
    .where(inArray(seatRows.id, rowIds))
    .orderBy(asc(seatRows.id))
    .for('update');
}

/** Reads every seat of the given rows in seat order, with its current owner. */
export async function readSeatsOfRows(
  executor: Executor,
  eventId: number,
  rowLabels: string[],
): Promise<SeatWithOwner[]> {
  const found = await executor
    .select({
      id: seats.id,
      number: seats.number,
      rowId: seatRows.id,
      rowLabel: seatRows.label,
      rowPosition: seatRows.position,
      sectionId: sections.id,
      pricePoisha: sections.pricePoisha,
      owner: { bookingId: bookings.id, status: bookings.status, expiresAt: bookings.expiresAt },
    })
    .from(seatRows)
    .innerJoin(sections, eq(sections.id, seatRows.sectionId))
    .innerJoin(seats, eq(seats.rowId, seatRows.id))
    .leftJoin(bookingSeats, and(eq(bookingSeats.seatId, seats.id), isNull(bookingSeats.releasedAt)))
    .leftJoin(bookings, eq(bookings.id, bookingSeats.bookingId))
    .where(and(eq(seatRows.eventId, eventId), inArray(seatRows.label, rowLabels)))
    .orderBy(asc(seatRows.position), asc(seats.number));

  return found.map(({ rowLabel, ...seat }) => ({
    ...seat,
    label: formatSeatLabel(rowLabel, seat.number),
  }));
}

/** Ends bookings that are still HELD and gives all their seats back. Returns the ones it ended. */
export async function endHolds(
  tx: Transaction,
  bookingIds: string[],
  status: 'EXPIRED' | 'RELEASED',
  at: Date,
): Promise<string[]> {
  if (bookingIds.length === 0) return [];

  // Another request may end the same holds from a different row, so the order matters here too.
  await tx
    .select({ id: bookings.id })
    .from(bookings)
    .where(inArray(bookings.id, bookingIds))
    .orderBy(asc(bookings.id))
    .for('update');

  const endedIds = await changeBookingStatus(tx, bookingIds, { from: 'HELD', to: status, at });

  await tx
    .update(bookingSeats)
    .set({ releasedAt: at })
    .where(and(inArray(bookingSeats.bookingId, endedIds), isNull(bookingSeats.releasedAt)));

  return endedIds;
}

export interface NewHold {
  eventId: number;
  customerId: number;
  createdAt: Date;
  expiresAt: Date;
  idempotencyKey: string;
  requestFingerprint: string;
  couponEntered: string | null;
}

export async function insertHold(tx: Transaction, hold: NewHold, price: PricedBooking) {
  const { seats: pricedSeats, ...totals } = price;
  const [booking] = await tx
    .insert(bookings)
    .values({ ...hold, ...totals })
    .returning({ id: bookings.id });

  const bookingId = booking!.id;
  await tx
    .insert(bookingSeats)
    .values(pricedSeats.map(({ id, netPoisha }) => ({ bookingId, seatId: id, netPoisha })));

  return bookingId;
}

export async function findByIdempotencyKey(tx: Transaction, customerId: number, key: string) {
  const [booking] = await tx
    .select({ id: bookings.id, requestFingerprint: bookings.requestFingerprint })
    .from(bookings)
    .where(and(eq(bookings.customerId, customerId), eq(bookings.idempotencyKey, key)));

  return booking;
}

/** The price that was fixed when the hold was made. */
export const PRICE_FIELDS = {
  grossPoisha: bookings.grossPoisha,
  seatDiscountPoisha: bookings.seatDiscountPoisha,
  seatPromotionNames: bookings.seatPromotionNames,
  subtotalPoisha: bookings.subtotalPoisha,
  bookingDiscountPoisha: bookings.bookingDiscountPoisha,
  bookingPromotionName: bookings.bookingPromotionName,
  serviceFeePoisha: bookings.serviceFeePoisha,
  vatPoisha: bookings.vatPoisha,
  payablePoisha: bookings.payablePoisha,
};

/** The booking as the customer sees it. */
export async function readHold(executor: Executor, bookingId: string) {
  const [booking] = await executor
    .select({
      id: bookings.id,
      eventSlug: events.slug,
      status: bookings.status,
      createdAt: bookings.createdAt,
      expiresAt: bookings.expiresAt,
      price: PRICE_FIELDS,
    })
    .from(bookings)
    .innerJoin(events, eq(events.id, bookings.eventId))
    .where(eq(bookings.id, bookingId));

  if (!booking) throw new Error(`Booking ${bookingId} does not exist`);

  const heldSeats = await executor
    .select({
      row: seatRows.label,
      number: seats.number,
      section: sections.name,
      netPoisha: bookingSeats.netPoisha,
    })
    .from(bookingSeats)
    .innerJoin(seats, eq(seats.id, bookingSeats.seatId))
    .innerJoin(seatRows, eq(seatRows.id, seats.rowId))
    .innerJoin(sections, eq(sections.id, seatRows.sectionId))
    .where(eq(bookingSeats.bookingId, bookingId))
    .orderBy(asc(seatRows.position), asc(seats.number));

  return {
    ...booking,
    seats: heldSeats.map(({ row, number, section, netPoisha }) => ({
      label: formatSeatLabel(row, number),
      section,
      netPoisha,
    })),
  };
}

export type Hold = Awaited<ReturnType<typeof readHold>>;
