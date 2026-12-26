import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import type { Booking } from '@/features/bookings/booking-queries';
import { getErrorMessage } from '@/lib/api-client';
import { formatBdt } from '@/lib/format';
import type { CheckoutState } from './checkout-state';
import { HoldCountdown } from './hold-countdown';
import { useCheckoutActions } from './use-checkout-actions';

interface PaymentPanelProps {
  booking: Booking;
  state: CheckoutState;
}

/** Shown while the hold is active: the time left and the way to pay. */
export function PaymentPanel({ booking, state }: PaymentPanelProps) {
  const { pay, release } = useCheckoutActions(booking.id);
  const isWaiting = state === 'waiting';
  const error = pay.error ?? release.error;

  return (
    <section
      aria-label="Payment"
      className="space-y-5 rounded-3xl bg-surface p-5 shadow-card sm:p-8"
    >
      <HoldCountdown booking={booking} />
      {isWaiting && (
        <Notice tone="info" title="Waiting for the payment result">
          This page updates by itself. If you have not paid yet, open the pay page again.
        </Notice>
      )}
      {state === 'failed' && (
        <Notice tone="error" title="The payment did not go through">
          Your seats are still held. You can try again until the time is over.
        </Notice>
      )}
      {error && (
        <Notice tone="error" title="That did not work">
          {getErrorMessage(error)}
        </Notice>
      )}
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button
          variant={isWaiting ? 'secondary' : 'primary'}
          onClick={() => pay.mutate()}
          isLoading={pay.isPending}
          disabled={release.isPending}
          className="sm:flex-1"
        >
          {isWaiting ? 'Open the pay page again' : `Pay ${formatBdt(booking.price.payablePoisha)}`}
        </Button>
        {/* Not while a payment is open, because its money would have to go back. */}
        {!isWaiting && (
          <Button
            variant="ghost"
            onClick={() => release.mutate()}
            isLoading={release.isPending}
            disabled={pay.isPending}
          >
            Give the seats back
          </Button>
        )}
      </div>
    </section>
  );
}
