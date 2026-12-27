import type { Booking } from '@/features/bookings/booking-queries';
import { formatCountdown } from '@/lib/format';
import { useSecondsLeft } from './use-seconds-left';

const LAST_MINUTE = 60;

/** Its own component, so only the clock is drawn again every second. */
export function HoldCountdown({ booking }: { booking: Booking }) {
  const { createdAt, expiresAt, clockOffsetMs } = booking;
  const secondsLeft = useSecondsLeft(expiresAt, clockOffsetMs);
  const totalSeconds = (Date.parse(expiresAt) - Date.parse(createdAt)) / 1000;
  const isLastMinute = secondsLeft <= LAST_MINUTE;

  return (
    <div>
      <div className="flex items-end justify-between gap-4">
        <p className="text-muted">Your seats are held for</p>
        <p
          role="timer"
          aria-label="Time left to pay"
          className={`text-2xl leading-none font-semibold tabular-nums ${isLastMinute ? 'text-danger' : ''}`}
        >
          {formatCountdown(secondsLeft)}
        </p>
      </div>
      <div aria-hidden className="mt-4 h-2.5 overflow-hidden rounded-full bg-line">
        <div
          className={`h-full origin-left rounded-full transition-transform ${isLastMinute ? 'bg-danger' : 'bg-brand'}`}
          style={{ transform: `scaleX(${Math.min(1, secondsLeft / totalSeconds)})` }}
        />
      </div>
      {/* Always there, so a screen reader notices when the text appears. */}
      <p role="status" className="mt-2 text-sm font-semibold text-danger empty:hidden">
        {isLastMinute && 'Less than one minute left.'}
      </p>
    </div>
  );
}
