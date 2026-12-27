import { Button } from '@/components/ui/button';
import { Money } from '@/components/ui/money';
import { Notice } from '@/components/ui/notice';
import type { Booking } from '@/features/bookings/booking-queries';
import { getErrorMessage } from '@/lib/api-client';
import { useCheckoutActions } from './use-checkout-actions';

interface PaymentActionsProps {
  booking: Booking;
  /** A payment has started and its result is not here yet. */
  isWaiting: boolean;
}

/** What a customer can do while the hold is active: pay or give the seats back. */
export function PaymentActions({ booking, isWaiting }: PaymentActionsProps) {
  const { pay, release } = useCheckoutActions(booking.id);
  const error = pay.error ?? release.error;

  return (
    <div className="space-y-2">
      {error && (
        <Notice tone="error" title="That did not work">
          {getErrorMessage(error)}
        </Notice>
      )}
      <Button
        variant={isWaiting ? 'secondary' : 'primary'}
        onClick={() => pay.mutate()}
        isLoading={pay.isPending}
        disabled={release.isPending}
        className="w-full"
      >
        {isWaiting ? (
          'Open the pay page again'
        ) : (
          <span>
            Pay <Money poisha={booking.price.payablePoisha} />
          </span>
        )}
      </Button>
      {/* Not while a payment is open, because its money would have to go back. */}
      {!isWaiting && (
        <Button
          variant="secondary"
          onClick={() => release.mutate()}
          isLoading={release.isPending}
          disabled={pay.isPending}
          className="w-full"
        >
          Give the seats back
        </Button>
      )}
    </div>
  );
}
