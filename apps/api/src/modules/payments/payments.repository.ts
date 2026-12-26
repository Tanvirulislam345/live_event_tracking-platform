import { and, asc, eq, isNull } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import type { Transaction } from '../../database/database.js';
import {
  bookings,
  bookingSeats,
  payments,
  seatRows,
  seats,
  webhookEvents,
  type PaymentStatus,
} from '../../database/schema/index.js';
import { formatSeatLabel } from '../holds/seat-label.js';

export type Booking = typeof bookings.$inferSelect;
export type Payment = typeof payments.$inferSelect;

export async function findBooking(tx: Transaction, id: string): Promise<Booking | undefined> {
  const [booking] = await tx.select().from(bookings).where(eq(bookings.id, id));
  return booking;
}

export async function findPayment(
  tx: Transaction,
  reference: string,
): Promise<Payment | undefined> {
  const [payment] = await tx.select().from(payments).where(eq(payments.reference, reference));
  return payment;
}

export async function findPendingPayment(
  tx: Transaction,
  bookingId: string,
): Promise<Payment | undefined> {
  const [payment] = await tx
    .select()
    .from(payments)
    .where(and(eq(payments.bookingId, bookingId), eq(payments.status, 'PENDING')));
  return payment;
}

export async function insertPayment(
  tx: Transaction,
  values: typeof payments.$inferInsert,
): Promise<Payment> {
  const [payment] = await tx.insert(payments).values(values).returning();
  return payment!;
}

export async function updatePayment(
  tx: Transaction,
  id: number,
  change: { status: PaymentStatus; problem: string | null },
) {
  await tx.update(payments).set(change).where(eq(payments.id, id));
}

export async function insertWebhookEvent(
  tx: Transaction,
  values: typeof webhookEvents.$inferInsert,
) {
  await tx.insert(webhookEvents).values(values);
}

/** The seats of an expired booking, each with the booking that owns it now. */
export async function readCurrentOwners(tx: Transaction, bookingId: string) {
  const currentClaims = alias(bookingSeats, 'current_claims');

  const found = await tx
    .select({
      row: seatRows.label,
      number: seats.number,
      owner: { bookingId: bookings.id, status: bookings.status, expiresAt: bookings.expiresAt },
    })
    .from(bookingSeats)
    .innerJoin(seats, eq(seats.id, bookingSeats.seatId))
    .innerJoin(seatRows, eq(seatRows.id, seats.rowId))
    .leftJoin(
      currentClaims,
      and(eq(currentClaims.seatId, bookingSeats.seatId), isNull(currentClaims.releasedAt)),
    )
    .leftJoin(bookings, eq(bookings.id, currentClaims.bookingId))
    .where(eq(bookingSeats.bookingId, bookingId))
    .orderBy(asc(seatRows.position), asc(seats.number));

  return found.map(({ row, number, owner }) => ({ label: formatSeatLabel(row, number), owner }));
}

export async function takeSeatsBack(tx: Transaction, bookingId: string) {
  await tx
    .update(bookingSeats)
    .set({ releasedAt: null })
    .where(eq(bookingSeats.bookingId, bookingId));
}
