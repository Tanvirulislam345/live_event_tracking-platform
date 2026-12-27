import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { Skeleton } from '@/components/ui/skeleton';
import { getErrorMessage } from '@/lib/api-client';
import type { BookingDetails, RefundSummary } from '@/lib/api-types';
import { countSeats, formatBdt, joinLabels } from '@/lib/format';
import { useCancellation } from './use-cancellation';

/** Lets the customer choose seats, see the refund and only then cancel. */
export function CancelSeats({ booking }: { booking: BookingDetails }) {
  const { selected, toggle, preview, cancel } = useCancellation(booking.id);
  const activeSeats = booking.seats.filter(({ refund }) => !refund);
  const hasStarted = Date.parse(booking.event.startsAt) <= Date.parse(booking.serverTime);
  // After a lost answer, a chosen seat can already be cancelled.
  const chosen = selected.filter((label) => activeSeats.some((seat) => seat.label === label));

  return (
    <section aria-label="Cancel seats" className="space-y-3">
      {cancel.data && (
        <Notice
          tone="info"
          title={`${joinLabels(cancel.data.seats.map(({ label }) => label))} cancelled`}
        >
          You get {formatBdt(cancel.data.refundPoisha)} back.
        </Notice>
      )}
      {activeSeats.length > 0 && !hasStarted && (
        <details className="group rounded-card bg-surface shadow-card">
          <summary className="cursor-pointer rounded-card px-5 py-4 font-semibold sm:px-6">
            Cancel seats
          </summary>
          <div className="space-y-4 px-5 pb-5 sm:px-6 sm:pb-6">
            <fieldset disabled={cancel.isPending}>
              <legend className="mb-2 text-muted">Which seats do you want to cancel?</legend>
              <div className="flex flex-wrap gap-2">
                {activeSeats.map(({ label }) => (
                  <label
                    key={label}
                    className="flex min-h-11 cursor-pointer items-center gap-2 rounded-control border-2 border-line px-3 font-semibold has-checked:border-danger has-checked:bg-danger-soft"
                  >
                    <input
                      type="checkbox"
                      checked={chosen.includes(label)}
                      onChange={() => toggle(label)}
                      className="size-5 accent-danger"
                    />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>
            {chosen.length > 0 && !preview.isError && <RefundPreview refund={preview.data} />}
            {(cancel.isError || (chosen.length > 0 && preview.isError)) && (
              <Notice tone="error" title="That did not work">
                {getErrorMessage(cancel.error ?? preview.error)}
              </Notice>
            )}
            <Button
              variant="danger"
              onClick={() => cancel.mutate()}
              // The customer must have seen the refund of exactly these seats.
              disabled={chosen.length === 0 || !preview.data || preview.isPlaceholderData}
              isLoading={cancel.isPending}
              className="w-full sm:w-auto"
            >
              {chosen.length === 0 ? 'Choose seats first' : `Cancel ${countSeats(chosen.length)}`}
            </Button>
          </div>
        </details>
      )}
    </section>
  );
}

function RefundPreview({ refund }: { refund: RefundSummary | undefined }) {
  if (!refund) return <Skeleton className="h-20" />;

  return (
    <div role="status" className="rounded-card bg-canvas px-4 py-3">
      <p className="text-lg font-semibold">Refund {formatBdt(refund.refundPoisha)}</p>
      <p className="text-sm text-muted">
        {refund.refundBps / 100}% of the seat price after discounts. The service fee and VAT are not
        refunded. Cancelling cannot be undone.
      </p>
    </div>
  );
}
