import type { BookingStatus, BookingSummary } from '@/lib/api-types';

interface BookingFilter {
  id: string;
  label: string;
  /** Null shows everything, also a hold that ended although the customer tried to pay. */
  statuses: BookingStatus[] | null;
  emptyText: string;
}

const ALL: BookingFilter = {
  id: 'all',
  label: 'All',
  statuses: null,
  emptyText: 'You have no bookings yet.',
};

/** The choices of the filter in My bookings. A new one needs only a new entry here. */
export const BOOKING_FILTERS: BookingFilter[] = [
  ALL,
  {
    id: 'held',
    label: 'Held',
    statuses: ['HELD'],
    emptyText: 'You hold no seats right now.',
  },
  {
    id: 'confirmed',
    label: 'Confirmed',
    statuses: ['PAID'],
    emptyText: 'You have no confirmed bookings.',
  },
  {
    id: 'cancelled',
    label: 'Cancelled',
    statuses: ['PARTIALLY_CANCELLED', 'CANCELLED'],
    emptyText: 'You have not cancelled anything.',
  },
];

/** The address can hold any text, so an unknown filter shows everything. */
export function findBookingFilter(id: string | null): BookingFilter {
  return BOOKING_FILTERS.find((filter) => filter.id === id) ?? ALL;
}

export function filterBookings(bookings: BookingSummary[], { statuses }: BookingFilter) {
  return statuses ? bookings.filter(({ status }) => statuses.includes(status)) : bookings;
}
