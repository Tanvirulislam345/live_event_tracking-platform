import type { Section } from '@/lib/api-types';
import { SeatButton } from './seat-button';

interface SeatSectionProps {
  section: Section;
  selected: string[];
  markedSeats: string[];
  tabStop: string | undefined;
}

/** A long row does not fit on a phone. The section scrolls sideways then, never the page. */
export function SeatSection({ section, selected, markedSeats, tabStop }: SeatSectionProps) {
  const { name, pricePoisha, rows } = section;

  return (
    <div
      role="rowgroup"
      aria-label={name}
      // Chrome makes a scroll area its own Tab stop, but here the seats already are one.
      tabIndex={-1}
      className="-mx-4 animate-fade overflow-x-auto px-4 py-1.5"
    >
      <div className="mx-auto w-max space-y-2">
        {rows.map((row) => (
          <div key={row.label} role="row" className="flex items-center justify-center gap-1.5">
            <span
              role="rowheader"
              className="sticky left-0 z-10 flex size-9 shrink-0 items-center justify-center rounded-full bg-surface font-semibold"
            >
              {row.label}
            </span>
            {row.seats.map((seat) => (
              <span key={seat.label} role="gridcell">
                <SeatButton
                  seat={seat}
                  pricePoisha={pricePoisha}
                  isSelected={selected.includes(seat.label)}
                  isMarked={markedSeats.includes(seat.label)}
                  isTabStop={seat.label === tabStop}
                />
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
