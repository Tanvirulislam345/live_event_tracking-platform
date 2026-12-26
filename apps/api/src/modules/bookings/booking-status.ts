import { and, eq, inArray } from 'drizzle-orm';
import type { Transaction } from '../../database/database.js';
import { bookings, type BookingStatus } from '../../database/schema/index.js';

/** Decision D4: every allowed move. A status with an empty list is final. */
const NEXT_STATUSES: Record<BookingStatus, BookingStatus[]> = {
  HELD: ['PAID', 'EXPIRED', 'RELEASED'],
  EXPIRED: ['PAID'], // Only for a late payment whose seats are all free (D3).
  RELEASED: [],
  PAID: ['PARTIALLY_CANCELLED', 'CANCELLED'],
  PARTIALLY_CANCELLED: ['CANCELLED'],
  CANCELLED: [],
};

export interface StatusChange {
  from: BookingStatus;
  to: BookingStatus;
  at: Date;
}

export function canChangeStatus(from: BookingStatus, to: BookingStatus): boolean {
  return NEXT_STATUSES[from].includes(to);
}

/** A hold is over at `expiresAt`, even when no worker has marked it as expired yet. */
export function getCurrentStatus(
  { status, expiresAt }: { status: BookingStatus; expiresAt: Date },
  at: Date,
): BookingStatus {
  return status === 'HELD' && expiresAt <= at ? 'EXPIRED' : status;
}

/**
 * The only place that changes a booking status. A booking that is no longer in the `from` status
 * stays as it is. Returns the ids that really changed.
 */
export async function changeBookingStatus(
  tx: Transaction,
  bookingIds: string[],
  { from, to, at }: StatusChange,
): Promise<string[]> {
  if (!canChangeStatus(from, to)) throw new Error(`A booking cannot go from ${from} to ${to}`);

  const changed = await tx
    .update(bookings)
    .set(to === 'PAID' ? { status: to, paidAt: at } : { status: to })
    .where(and(inArray(bookings.id, bookingIds), eq(bookings.status, from)))
    .returning({ id: bookings.id });

  return changed.map(({ id }) => id);
}
