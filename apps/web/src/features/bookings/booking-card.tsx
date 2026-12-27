import Link from 'next/link';
import type { BookingStatus, BookingSummary } from '@/lib/api-types';
import { formatBdt, formatDateTime, joinLabels } from '@/lib/format';
import { StatusBadge } from './status-badge';

const UNPAID: BookingStatus[] = ['HELD', 'EXPIRED', 'RELEASED'];

/** The whole card is one link: to the checkout before the payment and to the tickets after it. */
export function BookingCard({ booking }: { booking: BookingSummary }) {
  const { id, status, event, seats, payablePoisha } = booking;
  const page = UNPAID.includes(status) ? 'checkout' : 'bookings';

  return (
    <Link
      href={`/${page}/${id}`}
      className="flex flex-col gap-3 rounded-card border-2 border-transparent bg-surface p-5 shadow-card transition-colors hover:border-accent sm:flex-row sm:items-center sm:justify-between sm:px-6"
    >
      <div className="min-w-0">
        <h2 className="text-lg font-semibold">{event.name}</h2>
        <p className="text-muted">{formatDateTime(event.startsAt, event.timeZone)}</p>
        <p className="mt-2">
          <span className="font-semibold">{joinLabels(seats)}</span>, {formatBdt(payablePoisha)}
        </p>
      </div>
      <div className="shrink-0">
        <StatusBadge status={status} />
      </div>
    </Link>
  );
}
