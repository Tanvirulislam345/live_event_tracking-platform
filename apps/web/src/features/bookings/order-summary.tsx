import type { ReactNode } from 'react';
import { Card } from '@/components/ui/card';
import type { BookingDetails } from '@/lib/api-types';
import { PriceBreakdown } from './price-breakdown';

interface OrderSummaryProps {
  booking: BookingDetails;
  /** What the customer can do now, for example the buttons to pay. */
  children?: ReactNode;
  className?: string;
}

/** What the customer books and what it costs. Used at the checkout and in the booking. */
export function OrderSummary({ booking, children, className }: OrderSummaryProps) {
  return (
    <Card aria-label="Your order" className={className}>
      <h2 className="mb-4 text-lg font-semibold">Your order</h2>
      <ul aria-label="Seats" className="mb-5 flex flex-wrap gap-2">
        {booking.seats.map(({ label, section }) => (
          <li key={label} className="rounded-control bg-canvas px-3 py-1.5">
            <span className="font-semibold">{label}</span>{' '}
            <span className="text-sm text-muted">{section}</span>
          </li>
        ))}
      </ul>
      <PriceBreakdown price={booking.price} coupon={booking.couponEntered} />
      {children && <div className="mt-6">{children}</div>}
    </Card>
  );
}
