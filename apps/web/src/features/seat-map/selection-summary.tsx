import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { getErrorMessage } from '@/lib/api-client';
import type { SeatMap } from '@/lib/api-types';
import { formatBdt, formatTime, joinLabels } from '@/lib/format';
import type { Connection } from './use-live-seat-map';
import { useQuote } from './use-quote';
import type { SeatSelection } from './use-seat-selection';

interface SelectionSummaryProps {
  event: SeatMap['event'];
  connection: Connection;
  selection: SeatSelection;
}

/** Stays at the bottom of a phone and beside the map on a wide screen. */
export function SelectionSummary({ event, connection, selection }: SelectionSummaryProps) {
  const { selected, heldBooking, isHolding } = selection;

  return (
    <section
      aria-label="Your selection"
      className="sticky bottom-0 z-20 -mx-4 space-y-3 border-t border-slate-300 bg-white p-4 shadow-[0_-4px_12px_rgb(0_0_0/0.08)] lg:top-4 lg:bottom-auto lg:mx-0 lg:rounded-lg lg:border lg:shadow-none"
    >
      <SelectionMessages selection={selection} />
      {heldBooking ? (
        <>
          <Notice
            tone="info"
            title={`${joinLabels(heldBooking.seats.map(({ label }) => label))} held for you`}
          >
            <p>
              Until {formatTime(heldBooking.expiresAt, event.timeZone)}. Total{' '}
              {formatBdt(heldBooking.price.payablePoisha)}.
            </p>
          </Notice>
          <Button variant="secondary" onClick={selection.chooseMore} className="w-full">
            Choose more seats
          </Button>
        </>
      ) : (
        <div className="flex items-center justify-between gap-3 lg:flex-col lg:items-stretch">
          <div className="min-w-0">
            <p className="font-semibold">
              {selected.length > 0 ? selected.join(', ') : 'No seats chosen'}
            </p>
            {selected.length > 0 ? (
              <Total slug={event.slug} selected={selected} />
            ) : (
              <p className="text-sm text-slate-700">Up to {event.maxSeatsPerBooking} seats</p>
            )}
          </div>
          <Button
            onClick={selection.hold}
            disabled={selected.length === 0 || isHolding || connection !== 'live'}
            className="shrink-0"
          >
            {getHoldText(selected.length, isHolding, connection)}
          </Button>
        </div>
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

function Total({ slug, selected }: { slug: string; selected: string[] }) {
  const { data, isError, isPlaceholderData } = useQuote(slug, selected);

  if (isError) return <p className="text-sm">The price did not load. You see it after holding.</p>;
  if (!data) return <p className="text-sm text-slate-700">Calculating the price…</p>;

  return (
    <p className={`text-sm ${isPlaceholderData ? 'text-slate-600' : 'text-slate-900'}`}>
      Total <strong className="text-base">{formatBdt(data.payablePoisha)}</strong> with fee and VAT
    </p>
  );
}

function SelectionMessages({ selection }: { selection: SeatSelection }) {
  const { lostSeats, violations, holdError, selected } = selection;

  return (
    <>
      {lostSeats.length > 0 && (
        <Notice tone="warning" title={`${joinLabels(lostSeats)} just taken by someone else`}>
          <p>
            {selected.length > 0
              ? `You still have ${joinLabels(selected)}.`
              : 'Please choose other seats.'}
          </p>
        </Notice>
      )}
      {violations.length > 0 && (
        <Notice tone="error" title="These seats cannot be held together">
          <ul>
            {violations.map(({ rule, message }) => (
              <li key={rule + message}>{message}</li>
            ))}
          </ul>
        </Notice>
      )}
      {holdError && lostSeats.length === 0 && violations.length === 0 && (
        <Notice tone="error" title="Your seats are not confirmed yet">
          <p>{getErrorMessage(holdError)} Pressing Hold again never holds the seats twice.</p>
        </Notice>
      )}
    </>
  );
}
