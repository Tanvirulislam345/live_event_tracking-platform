import { queryOptions } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api-client';
import type { BookingDetails, BookingSummary } from '@/lib/api-types';

const POLL_MS = 2_000;

export interface Booking extends BookingDetails {
  /** How far the clock of the server is ahead of the clock of this browser. */
  clockOffsetMs: number;
}

/** Every key starts with "bookings", so one call can mark the list and the details as old. */
export const bookingsQuery = queryOptions({
  queryKey: ['bookings'],
  queryFn: ({ signal }) => apiFetch<BookingSummary[]>('/bookings', { signal }),
});

export function bookingQuery(id: string) {
  return queryOptions({
    queryKey: ['bookings', id],
    queryFn: async ({ signal }): Promise<Booking> => {
      const booking = await apiFetch<BookingDetails>(`/bookings/${encodeURIComponent(id)}`, {
        signal,
      });
      return { ...booking, clockOffsetMs: Date.parse(booking.serverTime) - Date.now() };
    },
    refetchInterval: ({ state }) => (state.data ? getNextLoad(state.data) : false),
  });
}

/** When to ask the server again. A finished booking changes only when the customer acts. */
function getNextLoad({ status, expiresAt, clockOffsetMs, payments, seats }: Booking) {
  const isPaymentOpen = payments.some((payment) => payment.status === 'PENDING');
  const isTicketMissing = seats.some(({ ticketId, refund }) => !ticketId && !refund);

  switch (status) {
    case 'HELD':
      // Without a payment, nothing happens before the hold ends.
      return isPaymentOpen
        ? POLL_MS
        : Math.max(Date.parse(expiresAt) - Date.now() - clockOffsetMs, POLL_MS);
    case 'EXPIRED':
      return isPaymentOpen ? POLL_MS : false;
    case 'PAID':
    case 'PARTIALLY_CANCELLED':
      return isTicketMissing ? POLL_MS : false;
    default:
      return false;
  }
}
