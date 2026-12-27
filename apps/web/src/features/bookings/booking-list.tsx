'use client';

import { useSuspenseQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { buttonStyle } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { SelectField } from '@/components/ui/field';
import { BookingCard } from './booking-card';
import { BOOKING_FILTERS, filterBookings, findBookingFilter } from './booking-filters';
import { bookingsQuery } from './booking-queries';

export function BookingList() {
  const { data: bookings } = useSuspenseQuery(bookingsQuery);
  const filter = findBookingFilter(useSearchParams().get('show'));
  const shown = filterBookings(bookings, filter);

  /** The filter is part of the address, so the back button returns to it. */
  function choose(id: string) {
    window.history.replaceState(null, '', `?show=${id}`);
  }

  return (
    <div className="space-y-5 pb-10">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold sm:text-2xl">My bookings</h1>
          <p className="mt-1 text-muted">Pay for held seats, see your tickets or cancel them.</p>
        </div>
        <div className="sm:w-56">
          <SelectField
            label="Show bookings"
            isLabelHidden
            value={filter.id}
            onChange={(event) => choose(event.target.value)}
          >
            {BOOKING_FILTERS.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label} ({filterBookings(bookings, option).length})
              </option>
            ))}
          </SelectField>
        </div>
      </div>
      {shown.length === 0 ? (
        <EmptyState text={filter.emptyText}>
          <Link href="/" className={buttonStyle()}>
            See all events
          </Link>
        </EmptyState>
      ) : (
        // The key lets the cards of another filter appear with the animation.
        <ul key={filter.id} className="animate-fade space-y-4">
          {shown.map((booking) => (
            <li key={booking.id}>
              <BookingCard booking={booking} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
