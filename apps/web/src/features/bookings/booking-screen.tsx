'use client';

import { useSuspenseQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { buttonStyle } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { formatBdt, formatDateTime } from '@/lib/format';
import { bookingQuery } from './booking-queries';
import { CancelSeats } from './cancel-seats';
import { OrderSummary } from './order-summary';
import { PaymentProblems } from './payment-problems';
import { StatusBadge } from './status-badge';
import { TicketList } from './ticket-list';

export function BookingScreen({ id }: { id: string }) {
  const { data: booking } = useSuspenseQuery(bookingQuery(id));
  const { event, seats, status, paidAt } = booking;
  const refundPoisha = seats.reduce((total, { refund }) => total + (refund?.amountPoisha ?? 0), 0);

  return (
    <div className="pb-10">
      <StatusBadge status={status} />
      <h1 className="mt-3 text-xl font-semibold sm:text-2xl">{event.name}</h1>
      <p className="mt-1 mb-5 text-muted">{formatDateTime(event.startsAt, event.timeZone)}</p>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-8">
        {paidAt ? (
          <div className="space-y-5">
            <PaymentProblems payments={booking.payments} />
            <TicketList seats={seats} />
            <CancelSeats booking={booking} />
          </div>
        ) : (
          <Card className="flex flex-col items-start gap-4">
            <p>This booking is not paid, so it has no tickets.</p>
            <Link href={`/checkout/${id}`} className={buttonStyle()}>
              Go to the checkout
            </Link>
          </Card>
        )}
        <div className="space-y-3">
          <OrderSummary booking={booking} />
          {refundPoisha > 0 && (
            <p className="flex justify-between gap-4 rounded-card bg-accent-soft px-5 py-3 font-semibold text-accent-strong sm:px-6">
              <span>Refunded</span>
              <span>{formatBdt(refundPoisha)}</span>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
