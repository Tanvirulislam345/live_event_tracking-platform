import type { Booking } from '@/features/bookings/booking-queries';
import { formatCountdown } from '@/lib/format';
import { useSecondsLeft } from './use-seconds-left';

const LAST_MINUTE = 60;

/** White on the dark banner. Its own component, so only the clock is drawn again every second. */
export function HoldCountdown({ booking }: { booking: Booking }) {
  const { createdAt, expiresAt, clockOffsetMs } = booking;
  const secondsLeft = useSecondsLeft(expiresAt, clockOffsetMs);
  const totalSeconds = (Date.parse(expiresAt) - Date.parse(createdAt)) / 1000;
  const isLastMinute = secondsLeft <= LAST_MINUTE;

  return (
    <div className="mt-6 flex flex-1 flex-col justify-end gap-3">
      <p className="font-medium">Your seats are held for</p>
      <p
        role="timer"
        aria-label="Time left to pay"
        className={`self-start rounded-control text-3xl font-semibold tabular-nums ${isLastMinute ? 'bg-danger px-3 py-1' : ''}`}
      >
        {formatCountdown(secondsLeft)}
      </p>
      <div aria-hidden className="h-2 overflow-hidden rounded-full bg-white/30">
        <div
          className="h-full origin-left rounded-full bg-brand transition-transform"
          style={{ transform: `scaleX(${Math.min(1, secondsLeft / totalSeconds)})` }}
        />
      </div>
      {/* Always there, so a screen reader notices when the text appears. */}
      <p role="status" className="text-sm font-semibold empty:hidden">
        {isLastMinute && 'Less than one minute left.'}
      </p>
    </div>
  );
}
