import { SEAT_LOOKS, SeatIcon, type SeatLook } from './seat-look';

const ENTRIES: { look: SeatLook; name: string }[] = [
  { look: 'free', name: 'Free' },
  { look: 'selected', name: 'Your choice' },
  { look: 'held', name: 'Held' },
  { look: 'sold', name: 'Sold' },
];

export function SeatLegend() {
  return (
    <ul aria-label="What the seats mean" className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
      {ENTRIES.map(({ look, name }) => (
        <li key={look} className="flex items-center gap-1.5">
          <span
            className={`flex size-6 items-center justify-center rounded border-2 text-xs font-semibold ${SEAT_LOOKS[look].style}`}
          >
            {look === 'free' ? <span aria-hidden>1</span> : <SeatIcon look={look} />}
          </span>
          {name}
        </li>
      ))}
    </ul>
  );
}
