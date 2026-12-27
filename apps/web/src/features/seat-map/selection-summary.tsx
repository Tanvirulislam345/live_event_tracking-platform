import { Button } from '@/components/ui/button';
import type { SeatMap } from '@/lib/api-types';
import { countSeats } from '@/lib/format';
import { CouponField } from './coupon-field';
import { QuoteTotal } from './quote-total';
import { SelectedSeats } from './selected-seats';
import { SelectionMessages } from './selection-messages';
import type { Connection } from './use-live-connection';
import type { SeatSelection } from './use-seat-selection';

interface SelectionSummaryProps {
  event: SeatMap['event'];
  connection: Connection;
  selection: SeatSelection;
}

/** Stays at the bottom of a phone and beside the map on a wide screen. */
export function SelectionSummary({ event, connection, selection }: SelectionSummaryProps) {
  const { selected, coupon, isHolding } = selection;
  const hasSeats = selected.length > 0;

  return (
    <section
      aria-label="Your selection"
      className="sticky bottom-0 z-20 -mx-4 space-y-3 rounded-t-card bg-surface p-4 shadow-sheet lg:top-22 lg:bottom-auto lg:mx-0 lg:rounded-card lg:p-6 lg:shadow-card"
    >
      <h2 className="hidden text-lg font-semibold lg:block">Your seats</h2>
      <SelectionMessages selection={selection} />
      {hasSeats && (
        <>
          <SelectedSeats selected={selected} onRemove={selection.toggle} />
          <CouponField coupon={coupon} onChange={selection.changeCoupon} />
        </>
      )}
      <div className="flex items-center justify-between gap-3 lg:flex-col lg:items-stretch lg:gap-5">
        {hasSeats ? (
          <QuoteTotal slug={event.slug} selected={selected} coupon={coupon} />
        ) : (
          <p className="text-muted">Choose up to {event.maxSeatsPerBooking} seats</p>
        )}
        <Button
          onClick={selection.hold}
          disabled={!hasSeats || connection !== 'live'}
          isLoading={isHolding}
          className="shrink-0"
        >
          {getHoldText(selected.length, isHolding, connection)}
        </Button>
      </div>
    </section>
  );
}

function getHoldText(count: number, isHolding: boolean, connection: Connection): string {
  if (connection !== 'live') return 'Connecting…';
  if (isHolding) return 'Holding…';
  if (count === 0) return 'Hold seats';
  return `Hold ${countSeats(count)}`;
}
