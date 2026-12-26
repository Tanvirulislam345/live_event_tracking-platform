import { Button } from '@/components/ui/button';
import type { SeatMap } from '@/lib/api-types';
import { HeldSeats } from './held-seats';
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
  const { selected, heldBooking, isHolding } = selection;
  const hasSeats = selected.length > 0;

  return (
    <section
      aria-label="Your selection"
      className="sticky bottom-0 z-20 -mx-4 space-y-3 rounded-t-3xl bg-surface p-4 shadow-[0_-8px_32px_rgb(33_20_15/0.14)] lg:top-6 lg:bottom-auto lg:mx-0 lg:rounded-3xl lg:p-6 lg:shadow-card"
    >
      <h2 className="hidden text-xl font-bold lg:block">Your seats</h2>
      <SelectionMessages selection={selection} />
      {heldBooking ? (
        <HeldSeats
          hold={heldBooking}
          timeZone={event.timeZone}
          onChooseMore={selection.chooseMore}
        />
      ) : (
        <>
          {hasSeats && <SelectedSeats selected={selected} onRemove={selection.toggle} />}
          <div className="flex items-center justify-between gap-3 lg:flex-col lg:items-stretch lg:gap-5">
            {hasSeats ? (
              <QuoteTotal slug={event.slug} selected={selected} />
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
        </>
      )}
    </section>
  );
}

function getHoldText(count: number, isHolding: boolean, connection: Connection): string {
  if (connection !== 'live') return 'Connecting…';
  if (isHolding) return 'Holding…';
  if (count === 0) return 'Hold seats';
  return `Hold ${count} ${count === 1 ? 'seat' : 'seats'}`;
}
