import type { IconName } from '@/components/ui/icon';
import type { SeatState } from '@/lib/api-types';

export type SeatLook = SeatState | 'selected';

/** Each state has its own icon, text and colour, so the colour alone never carries the meaning. */
export const SEAT_LOOKS: Record<
  SeatLook,
  { text: string; legend: string; style: string; icon: IconName | null }
> = {
  free: {
    text: 'free',
    legend: 'Free',
    style: 'border-control bg-surface text-ink',
    icon: null,
  },
  selected: {
    text: 'selected',
    legend: 'Your choice',
    style: 'border-accent-strong bg-accent text-white',
    icon: 'check',
  },
  held: {
    text: 'held',
    legend: 'Held',
    style: 'border-dashed border-muted bg-brand-soft text-ink',
    icon: 'clock',
  },
  sold: {
    text: 'sold',
    legend: 'Sold',
    style: 'border-taken bg-taken text-muted',
    icon: 'close',
  },
};
