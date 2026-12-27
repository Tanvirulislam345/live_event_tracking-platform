'use client';

import { useSuspenseQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { buttonStyle } from '@/components/ui/button';
import { BookingCard } from './booking-card';
import { bookingsQuery } from './booking-queries';

export function BookingList() {
  const { data: bookings } = useSuspenseQuery(bookingsQuery);

  if (bookings.length === 0) {
    return (
      <div className="flex flex-col items-center gap-4 rounded-card bg-surface px-6 py-12 text-center shadow-card">
        <p className="text-muted">You have no bookings yet.</p>
        <Link href="/" className={buttonStyle()}>
          See all events
        </Link>
      </div>
    );
  }

  return (
    <ul className="space-y-4 pb-10">
      {bookings.map((booking) => (
        <li key={booking.id}>
          <BookingCard booking={booking} />
        </li>
      ))}
    </ul>
  );
}
