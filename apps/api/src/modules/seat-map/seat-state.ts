import { isTaken, type SeatOwner } from '../holds/seat-availability.js';

/** Everything a seat map may know about a seat. It never says who has it. */
export type SeatState = 'free' | 'held' | 'sold';

export function getSeatState(owner: SeatOwner | null, at: Date): SeatState {
  if (!isTaken({ owner }, at)) return 'free';
  return owner?.status === 'HELD' ? 'held' : 'sold';
}
