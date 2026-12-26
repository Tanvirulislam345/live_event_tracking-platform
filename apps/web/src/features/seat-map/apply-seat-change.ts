import type { SeatChange, SeatMap } from '@/lib/api-types';

/**
 * Puts the seats of one message on the map. The caller has checked that the version is the next.
 * Rows and sections without a change stay the same objects, so React does not draw them again.
 */
export function applySeatChange(map: SeatMap, change: SeatChange): SeatMap {
  const newStates = new Map(change.seats.map(({ label, state }) => [label, state]));

  return {
    ...map,
    version: change.version,
    sections: map.sections.map((section) => {
      const rows = section.rows.map((row) => {
        if (!row.seats.some(({ label }) => newStates.has(label))) return row;

        const seats = row.seats.map((seat) => ({
          ...seat,
          state: newStates.get(seat.label) ?? seat.state,
        }));
        return { ...row, seats };
      });

      return rows.some((row, index) => row !== section.rows[index])
        ? { ...section, rows }
        : section;
    }),
  };
}
