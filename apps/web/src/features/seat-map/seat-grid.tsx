import { useState, type KeyboardEvent, type MouseEvent } from 'react';
import type { Section } from '@/lib/api-types';
import { formatBdt } from '@/lib/format';
import { findNextSeat } from './grid-navigation';
import { SeatButton } from './seat-button';

interface SeatGridProps {
  sections: Section[];
  /** The only section shown on a phone. A wide screen shows all of them. */
  activeSection: Section;
  selected: string[];
  markedSeats: string[];
  onToggle: (label: string) => void;
  onSectionFocus: (name: string) => void;
}

export function SeatGrid({
  sections,
  activeSection,
  selected,
  markedSeats,
  onToggle,
  onSectionFocus,
}: SeatGridProps) {
  const [focusedSeat, setFocusedSeat] = useState<string | null>(null);

  // Tab returns to the last seat, unless a phone shows another section now.
  const activeSeats = activeSection.rows.flatMap(({ seats }) => seats);
  const tabStop =
    activeSeats.find(({ label }) => label === focusedSeat)?.label ?? activeSeats[0]?.label;

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const seat = findNextSeat(event.currentTarget, event.target as HTMLElement, event.key);
    if (!seat) return;

    event.preventDefault(); // The arrow keys must not scroll the page as well.
    seat.focus();
  }

  function handleClick(event: MouseEvent<HTMLDivElement>) {
    const seat = (event.target as HTMLElement).closest<HTMLElement>('[data-seat]');
    if (seat?.dataset.seat && seat.ariaDisabled !== 'true') onToggle(seat.dataset.seat);
  }

  return (
    <div
      role="grid"
      aria-label="Seats"
      onKeyDown={handleKeyDown}
      onClick={handleClick}
      onFocus={(event) => setFocusedSeat(event.target.dataset.seat ?? null)}
      className="space-y-6"
    >
      {sections.map((section) => (
        <div
          key={section.name}
          role="rowgroup"
          onFocus={() => onSectionFocus(section.name)}
          aria-label={section.name}
          className={section === activeSection ? '' : 'hidden lg:block'}
        >
          <p className="mb-2 hidden font-semibold lg:block" aria-hidden>
            {section.name} · {formatBdt(section.pricePoisha)}
          </p>
          {/* A row does not fit on a phone. The whole section scrolls sideways, never the page. */}
          <div
            // Chrome makes a scroll area its own Tab stop, but here the seats already are one.
            tabIndex={-1}
            className="-mx-4 overflow-x-auto px-4 py-1 lg:mx-0 lg:px-1"
          >
            <div className="w-max space-y-2">
              {section.rows.map((row) => (
                <div key={row.label} role="row" className="flex items-center gap-1.5">
                  <span
                    role="rowheader"
                    className="sticky left-0 z-10 flex h-11 w-8 shrink-0 items-center justify-center rounded bg-slate-50 font-bold"
                  >
                    {row.label}
                  </span>
                  {row.seats.map((seat) => (
                    <span key={seat.label} role="gridcell">
                      <SeatButton
                        seat={seat}
                        pricePoisha={section.pricePoisha}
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
      ))}
    </div>
  );
}
