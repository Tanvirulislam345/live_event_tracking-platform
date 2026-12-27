import type { Section } from '@/lib/api-types';
import { formatBdt } from '@/lib/format';
import { SeatButton } from './seat-button';

interface SeatSectionProps {
  section: Section;
  /** A phone shows only the active section. A wide screen shows all of them. */
  isActive: boolean;
  selected: string[];
  markedSeats: string[];
  tabStop: string | undefined;
  onFocus: (name: string) => void;
}

export function SeatSection({
  section,
  isActive,
  selected,
  markedSeats,
  tabStop,
  onFocus,
}: SeatSectionProps) {
  const { name, pricePoisha, rows } = section;

  return (
    <div
      role="rowgroup"
      aria-label={name}
      onFocus={() => onFocus(name)}
      className={isActive ? '' : 'hidden lg:block'}
    >
      <p aria-hidden className="mb-3 hidden items-baseline justify-center gap-2 lg:flex">
        <span className="text-lg font-semibold">{name}</span>
        <span className="text-muted">{formatBdt(pricePoisha)}</span>
      </p>
      {/* A row does not fit on a phone. The whole section scrolls sideways, never the page. */}
      <div
        // Chrome makes a scroll area its own Tab stop, but here the seats already are one.
        tabIndex={-1}
        className="-mx-4 overflow-x-auto px-4 py-1.5"
      >
        <div className="mx-auto w-max space-y-2">
          {rows.map((row) => (
            <div key={row.label} role="row" className="flex items-center justify-center gap-1.5">
              <span
                role="rowheader"
                className="sticky left-0 z-10 flex size-9 shrink-0 items-center justify-center rounded-full bg-canvas font-semibold"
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
    </div>
  );
}
