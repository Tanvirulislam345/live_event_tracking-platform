import type { BookingDetails } from '@/lib/api-types';
import { PriceBreakdown } from './price-breakdown';

/** What the customer books and what it costs. Used at the checkout and in the booking. */
export function OrderSummary({ booking }: { booking: BookingDetails }) {
  return (
    <section aria-label="Your order" className="rounded-3xl bg-surface p-5 shadow-card sm:p-6">
      <h2 className="mb-4 text-lg font-semibold">Your order</h2>
      <ul aria-label="Seats" className="mb-5 flex flex-wrap gap-2">
        {booking.seats.map(({ label, section }) => (
          <li key={label} className="rounded-xl bg-canvas px-3 py-1.5">
            <span className="font-semibold">{label}</span>{' '}
            <span className="text-sm text-muted">{section}</span>
          </li>
        ))}
      </ul>
      <PriceBreakdown price={booking.price} coupon={booking.couponEntered} />
    </section>
  );
}
