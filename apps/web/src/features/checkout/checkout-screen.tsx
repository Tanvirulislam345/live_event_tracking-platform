'use client';

import { useSuspenseQuery } from '@tanstack/react-query';
import { bookingQuery } from '@/features/bookings/booking-queries';
import { OrderSummary } from '@/features/bookings/order-summary';
import { formatDateTime } from '@/lib/format';
import { CheckoutResult } from './checkout-result';
import { getCheckoutState } from './checkout-state';
import { PaymentPanel } from './payment-panel';

export function CheckoutScreen({ id }: { id: string }) {
  const { data: booking } = useSuspenseQuery(bookingQuery(id));
  const { event } = booking;
  const state = getCheckoutState(booking);
  const canPay = state === 'ready' || state === 'waiting' || state === 'failed';

  return (
    <div className="pb-10">
      <h1 className="text-xl font-semibold sm:text-2xl">Checkout</h1>
      <p className="mt-1 mb-5 text-muted">
        {event.name}, {formatDateTime(event.startsAt, event.timeZone)}
      </p>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-8">
        {canPay ? (
          <PaymentPanel booking={booking} state={state} />
        ) : (
          <CheckoutResult booking={booking} state={state} />
        )}
        <OrderSummary booking={booking} />
      </div>
    </div>
  );
}
