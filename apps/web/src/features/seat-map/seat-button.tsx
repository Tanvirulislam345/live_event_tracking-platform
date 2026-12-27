import { memo } from 'react';
import { Icon } from '@/components/ui/icon';
import type { Seat } from '@/lib/api-types';
import { formatBdt } from '@/lib/format';
import { SEAT_LOOKS } from './seat-looks';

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
  const { text, style, icon } = SEAT_LOOKS[look];
  const isTaken = look === 'held' || look === 'sold';

  return (
    <button
      type="button"
      data-seat={seat.label}
      tabIndex={isTabStop ? 0 : -1}
      aria-label={`${seat.label}, ${text}, ${formatBdt(pricePoisha)}${isMarked ? ', see the message' : ''}`}
      aria-pressed={isSelected}
      // Not `disabled`, because the keyboard must be able to pass over a taken seat.
      aria-disabled={isTaken}
      className={`flex size-11 scroll-mx-12 scroll-my-48 flex-col items-center justify-center rounded-t-2xl rounded-b-lg border-2 border-b-5 text-sm leading-none font-semibold transition-colors aria-disabled:cursor-not-allowed ${style} ${
        look === 'free' ? 'hover:border-accent hover:bg-accent-soft' : ''
      } ${isMarked ? 'ring-3 ring-danger ring-offset-2 ring-offset-surface' : ''}`}
    >
      {icon && <Icon name={icon} className={`size-4 ${isSelected ? 'animate-pop' : ''}`} />}
      <span className={icon ? 'text-sm' : ''}>{seat.number}</span>
    </button>
  );
});
