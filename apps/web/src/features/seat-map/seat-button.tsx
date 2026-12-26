import { memo } from 'react';
import type { Seat } from '@/lib/api-types';
import { formatBdt } from '@/lib/format';
import { SEAT_LOOKS, SeatIcon } from './seat-look';

interface SeatButtonProps {
  seat: Seat;
  pricePoisha: number;
  isSelected: boolean;
  /** A seat the server named in a broken rule, for example one that would be left alone. */
  isMarked: boolean;
  /** Only one seat of the map can be reached with Tab. The arrow keys reach the others. */
  isTabStop: boolean;
}

/** `memo` draws only the seats that changed. Clicks are handled once, in the grid. */
export const SeatButton = memo(function SeatButton({
  seat,
  pricePoisha,
  isSelected,
  isMarked,
  isTabStop,
}: SeatButtonProps) {
  const look = isSelected ? 'selected' : seat.state;
  const { text, style } = SEAT_LOOKS[look];

  return (
    <button
      type="button"
      data-seat={seat.label}
      tabIndex={isTabStop ? 0 : -1}
      aria-label={`${seat.label}, ${text}, ${formatBdt(pricePoisha)}${isMarked ? ', see the message' : ''}`}
      aria-pressed={isSelected}
      // Not `disabled`, because the keyboard must be able to pass over a taken seat.
      aria-disabled={look === 'held' || look === 'sold'}
      className={`flex size-11 scroll-mx-12 scroll-my-48 flex-col items-center justify-center rounded-lg border-2 text-sm leading-none font-semibold aria-disabled:cursor-not-allowed ${style} ${
        isMarked ? 'ring-3 ring-red-700 ring-offset-1' : ''
      }`}
    >
      <SeatIcon look={look} />
      <span className={look === 'free' ? '' : 'text-xs'}>{seat.number}</span>
    </button>
  );
});
