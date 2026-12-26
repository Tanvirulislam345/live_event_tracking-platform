import type { SeatState } from '@/lib/api-types';

export type SeatLook = SeatState | 'selected';

/** Each state has its own icon, text and colour, so the colour alone never carries the meaning. */
export const SEAT_LOOKS: Record<SeatLook, { text: string; style: string; icon: string | null }> = {
  free: { text: 'free', style: 'border-slate-500 bg-white text-slate-900', icon: null },
  selected: {
    text: 'selected',
    style: 'border-indigo-700 bg-indigo-700 text-white',
    icon: 'M4 10.5l4 4 8-9',
  },
  held: {
    text: 'held',
    style: 'border-dashed border-amber-800 bg-amber-100 text-amber-950',
    icon: 'M10 5v5l3 2M10 2a8 8 0 1 0 0 16a8 8 0 1 0 0-16',
  },
  sold: {
    text: 'sold',
    style: 'border-slate-300 bg-slate-300 text-slate-700',
    icon: 'M5 5l10 10M15 5L5 15',
  },
};

export function SeatIcon({ look }: { look: SeatLook }) {
  const { icon } = SEAT_LOOKS[look];
  if (!icon) return null;

  return (
    <svg
      aria-hidden
      viewBox="0 0 20 20"
      className="size-4 fill-none stroke-current stroke-2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={icon} />
    </svg>
  );
}
