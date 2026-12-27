import { useState, type FocusEvent, type KeyboardEvent, type MouseEvent } from 'react';
import type { Section } from '@/lib/api-types';
import { findNextSeat } from './grid-navigation';
import { SeatSection } from './seat-section';

interface SeatGridProps {
  section: Section;
  selected: string[];
  markedSeats: string[];
  /** Missing for someone who may only watch. */
  onToggle?: (label: string) => void;
}

/** The seats of one section as a grid. It handles clicks and arrow keys for every seat inside. */
export function SeatGrid({ section, selected, markedSeats, onToggle }: SeatGridProps) {
  const [focusedSeat, setFocusedSeat] = useState<string>();

  // Tab returns to the last seat, unless another section is open now.
  const activeSeats = section.rows.flatMap(({ seats }) => seats);
  const tabStop =
    activeSeats.find(({ label }) => label === focusedSeat)?.label ?? activeSeats[0]?.label;

  function handleFocus(event: FocusEvent<HTMLDivElement>) {
    setFocusedSeat(event.target.dataset.seat);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const seat = findNextSeat(event.currentTarget, event.target as HTMLElement, event.key);
    if (!seat) return;

    event.preventDefault(); // The arrow keys must not scroll the page as well.
    seat.focus();
  }

  function handleClick(event: MouseEvent<HTMLDivElement>) {
    const seat = (event.target as HTMLElement).closest<HTMLElement>('[data-seat]');
    if (seat?.dataset.seat && seat.ariaDisabled !== 'true') onToggle?.(seat.dataset.seat);
  }

  return (
    <div
      role="grid"
      aria-label="Seats"
      onFocus={handleFocus}
      onKeyDown={handleKeyDown}
      onClick={handleClick}
      className="min-w-0 rounded-card bg-surface p-4 shadow-card"
    >
      {/* The key lets every section appear with the animation and scrolled to its first seat. */}
      <SeatSection
        key={section.name}
        section={section}
        selected={selected}
        markedSeats={markedSeats}
        tabStop={tabStop}
      />
    </div>
  );
}
