import type { SeatChange, SeatMap } from '@/lib/api-types';

/** Puts the seats of one message on the map. The caller has checked that the version is the next. */
export function applySeatChange(map: SeatMap, change: SeatChange): SeatMap {
  const newStates = new Map(change.seats.map(({ label, state }) => [label, state]));

  return {
    ...map,
    version: change.version,
    sections: map.sections.map((section) => ({
      ...section,
      rows: section.rows.map((row) => ({
        ...row,
        seats: row.seats.map((seat) => {
          const state = newStates.get(seat.label);
          return state ? { ...seat, state } : seat;
        }),
      })),
    })),
  };
}
