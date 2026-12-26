/** Finds the seat to focus after an arrow key. Works only with the rows that are on the screen. */
export function findNextSeat(grid: HTMLElement, current: HTMLElement, key: string) {
  const rows = [...grid.querySelectorAll<HTMLElement>('[role="row"]')]
    .filter((row) => row.offsetParent !== null)
    .map((row) => [...row.querySelectorAll<HTMLElement>('[data-seat]')]);
  const rowIndex = rows.findIndex((row) => row.includes(current));
  const row = rows[rowIndex] ?? [];
  const seatIndex = row.indexOf(current);

  switch (key) {
    case 'ArrowLeft':
      return row[seatIndex - 1];
    case 'ArrowRight':
      return row[seatIndex + 1];
    case 'ArrowUp':
      return pickSeat(rows[rowIndex - 1], seatIndex);
    case 'ArrowDown':
      return pickSeat(rows[rowIndex + 1], seatIndex);
    case 'Home':
      return row[0];
    case 'End':
      return row.at(-1);
    default:
      return undefined;
  }
}

/** The same place in another row, or its last seat when that row is shorter. */
function pickSeat(row: HTMLElement[] | undefined, index: number): HTMLElement | undefined {
  return row?.[index] ?? row?.at(-1);
}
