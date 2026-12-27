'use client';

import { useSuspenseQuery } from '@tanstack/react-query';
import { Notice } from '@/components/ui/notice';
import { bookingQuery } from '@/features/bookings/booking-queries';
import { OrderSummary } from '@/features/bookings/order-summary';
import { EventBanner } from '@/features/events/event-banner';
import { CheckoutResult } from './checkout-result';
import { getCheckoutState } from './checkout-state';
import { HoldCountdown } from './hold-countdown';
import { PaymentActions } from './payment-actions';

export function CheckoutScreen({ id }: { id: string }) {
  const { data: booking } = useSuspenseQuery(bookingQuery(id));
  const state = getCheckoutState(booking);
  const canPay = state === 'ready' || state === 'waiting' || state === 'failed';

  return (
    <div className="grid gap-4 pb-10 lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-6">
      <div className="flex flex-col gap-4">
        {canPay ? (
          // On a wide screen the banner is as high as the order beside it.
          <EventBanner event={booking.event} className="flex flex-1 flex-col">
            <HoldCountdown booking={booking} />
          </EventBanner>
        ) : (
          <EventBanner event={booking.event} />
        )}
        {state === 'waiting' && (
          <Notice tone="info" title="Waiting for the payment result">
            This page updates by itself. If you have not paid yet, open the pay page again.
          </Notice>
        )}
        {state === 'failed' && (
          <Notice tone="error" title="The payment did not go through">
            Your seats are still held. You can try again until the time is over.
          </Notice>
        )}
        {!canPay && <CheckoutResult booking={booking} state={state} />}
      </div>
      <div>
        <OrderSummary booking={booking}>
          {canPay && <PaymentActions booking={booking} isWaiting={state === 'waiting'} />}
        </OrderSummary>
      </div>
    </div>
  );
}
