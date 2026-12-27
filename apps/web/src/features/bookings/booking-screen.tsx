'use client';

import { useSuspenseQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { buttonStyle } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Money } from '@/components/ui/money';
import { EventBanner } from '@/features/events/event-banner';
import { bookingQuery } from './booking-queries';
import { OrderSummary } from './order-summary';
import { PaymentProblems } from './payment-problems';
import { StatusBadge } from './status-badge';
import { TicketList } from './ticket-list';

export function BookingScreen({ id }: { id: string }) {
  const { data: booking } = useSuspenseQuery(bookingQuery(id));
  const { event, seats, status, paidAt, payments } = booking;
  const refundPoisha = seats.reduce((total, { refund }) => total + (refund?.amountPoisha ?? 0), 0);

  return (
    // A wide screen shows everything at once and only the tickets scroll. A phone scrolls the page.
    <div className="grid gap-4 pb-10 lg:h-[calc(100dvh-6rem)] lg:min-h-112 lg:grid-cols-[minmax(0,1fr)_24rem] lg:grid-rows-[minmax(0,1fr)] lg:gap-6 lg:pb-6">
      <div className="flex min-h-0 flex-col gap-4">
        <EventBanner event={event} top={<StatusBadge status={status} />} className="shrink-0" />
        {paidAt ? (
          <>
            <PaymentProblems payments={payments} />
            <TicketList booking={booking} />
          </>
        ) : (
          <Card className="flex flex-col items-start gap-4">
            <p>This booking is not paid, so it has no tickets.</p>
            <Link href={`/checkout/${id}`} className={buttonStyle()}>
              Go to the checkout
            </Link>
          </Card>
        )}
      </div>
      {/* Scrolls by itself only when a very long order does not fit. */}
      <OrderSummary booking={booking} className="lg:max-h-full lg:self-start lg:overflow-y-auto">
        {refundPoisha > 0 && (
          <p className="flex justify-between gap-4 rounded-control bg-accent-soft px-4 py-3 font-semibold text-accent-strong">
            <span>Refunded</span>
            <span>
              <Money poisha={refundPoisha} />
            </span>
          </p>
        )}
      </OrderSummary>
    </div>
  );
}
