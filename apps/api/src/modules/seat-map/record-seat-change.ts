import { and, asc, eq, inArray, isNull, sql } from 'drizzle-orm';
import type { Transaction } from '../../database/database.js';
import { bookings, bookingSeats, events, seatRows, seats } from '../../database/schema/index.js';
import { formatSeatLabel } from '../holds/seat-label.js';
import { getSeatState, type SeatState } from './seat-state.js';

/** The message that every open map of the event receives. */
export interface SeatChange {
  eventSlug: string;
  version: number;
  seats: { label: string; state: SeatState }[];
}

/**
 * Raises the version of the event and reads the new state of every seat of these bookings (D6).
 * Call it last in the transaction, because other changes to the event wait here until the commit.
 * That wait also gives the versions the same order as the commits.
 */
export async function recordSeatChange(
  tx: Transaction,
  eventId: number,
  bookingIds: string[],
  at: Date,
): Promise<SeatChange> {
  const [event] = await tx
    .update(events)
    .set({ seatMapVersion: sql`${events.seatMapVersion} + 1` })
    .where(eq(events.id, eventId))
    .returning({ eventSlug: events.slug, version: events.seatMapVersion });

  if (!event) throw new Error(`Event ${eventId} does not exist`);

  const changedSeatIds = tx
    .select({ id: bookingSeats.seatId })
    .from(bookingSeats)
    .where(inArray(bookingSeats.bookingId, bookingIds));

  const changedSeats = await tx
    .select({
      row: seatRows.label,
      number: seats.number,
      owner: { bookingId: bookings.id, status: bookings.status, expiresAt: bookings.expiresAt },
    })
    .from(seats)
    .innerJoin(seatRows, eq(seatRows.id, seats.rowId))
    .leftJoin(bookingSeats, and(eq(bookingSeats.seatId, seats.id), isNull(bookingSeats.releasedAt)))
    .leftJoin(bookings, eq(bookings.id, bookingSeats.bookingId))
    .where(inArray(seats.id, changedSeatIds))
    .orderBy(asc(seatRows.position), asc(seats.number));

  return {
    ...event,
    seats: changedSeats.map(({ row, number, owner }) => ({
      label: formatSeatLabel(row, number),
      state: getSeatState(owner, at),
    })),
  };
}
