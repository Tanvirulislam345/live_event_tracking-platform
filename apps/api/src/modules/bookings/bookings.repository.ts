import { and, asc, desc, eq, exists, gt, inArray, isNotNull, or } from 'drizzle-orm';
import type { Executor } from '../../database/database.js';
import {
  bookings,
  bookingSeats,
  events,
  payments,
  refunds,
  seatRows,
  seats,
  sections,
  tickets,
} from '../../database/schema/index.js';
import { PRICE_FIELDS } from '../holds/holds.repository.js';
import { formatSeatLabel } from '../holds/seat-label.js';

const MAX_LISTED_BOOKINGS = 100;

const SUMMARY_FIELDS = {
  id: bookings.id,
  status: bookings.status,
  createdAt: bookings.createdAt,
  expiresAt: bookings.expiresAt,
  event: {
    slug: events.slug,
    name: events.name,
    startsAt: events.startsAt,
    timeZone: events.timeZone,
  },
};

/** The newest bookings first. A hold that ended before the customer tried to pay is left out. */
export function readBookingsOfCustomer(executor: Executor, customerId: number, at: Date) {
  const paymentsOfBooking = executor
    .select({ id: payments.id })
    .from(payments)
    .where(eq(payments.bookingId, bookings.id));

  return executor
    .select({ ...SUMMARY_FIELDS, payablePoisha: bookings.payablePoisha })
    .from(bookings)
    .innerJoin(events, eq(events.id, bookings.eventId))
    .where(
      and(
        eq(bookings.customerId, customerId),
        or(
          and(eq(bookings.status, 'HELD'), gt(bookings.expiresAt, at)),
          isNotNull(bookings.paidAt),
          exists(paymentsOfBooking),
        ),
      ),
    )
    .orderBy(desc(bookings.createdAt), desc(bookings.id))
    .limit(MAX_LISTED_BOOKINGS);
}

/** Returns nothing for the booking of another customer, so it looks like it does not exist. */
export async function findBookingOfCustomer(
  executor: Executor,
  customerId: number,
  bookingId: string,
) {
  const [booking] = await executor
    .select({
      ...SUMMARY_FIELDS,
      paidAt: bookings.paidAt,
      couponEntered: bookings.couponEntered,
      price: PRICE_FIELDS,
    })
    .from(bookings)
    .innerJoin(events, eq(events.id, bookings.eventId))
    .where(and(eq(bookings.id, bookingId), eq(bookings.customerId, customerId)));

  return booking;
}

/** Every seat of these bookings in map order, with its ticket and its refund if there is one. */
export async function readSeatsOfBookings(executor: Executor, bookingIds: string[]) {
  const found = await executor
    .select({
      bookingId: bookingSeats.bookingId,
      row: seatRows.label,
      number: seats.number,
      section: sections.name,
      netPoisha: bookingSeats.netPoisha,
      ticketId: tickets.id,
      refund: {
        refundBps: refunds.refundBps,
        amountPoisha: refunds.amountPoisha,
        createdAt: refunds.createdAt,
      },
    })
    .from(bookingSeats)
    .innerJoin(seats, eq(seats.id, bookingSeats.seatId))
    .innerJoin(seatRows, eq(seatRows.id, seats.rowId))
    .innerJoin(sections, eq(sections.id, seatRows.sectionId))
    .leftJoin(tickets, eq(tickets.bookingSeatId, bookingSeats.id))
    .leftJoin(refunds, eq(refunds.bookingSeatId, bookingSeats.id))
    .where(inArray(bookingSeats.bookingId, bookingIds))
    .orderBy(asc(seatRows.position), asc(seats.number));

  return found.map(({ row, number, ...seat }) => ({
    ...seat,
    label: formatSeatLabel(row, number),
  }));
}

/** Every try to pay, the first one first. */
export function readPaymentsOfBooking(executor: Executor, bookingId: string) {
  return executor
    .select({ status: payments.status, problem: payments.problem })
    .from(payments)
    .where(eq(payments.bookingId, bookingId))
    .orderBy(asc(payments.id));
}
