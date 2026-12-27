import { findViolations, type RowSeat } from '../../src/modules/holds/seat-rules.js';

/**
 * Question Q6: sells one seat at a time in every possible order and stops at the first round in which
 * some row has no bookable single seat left. It asks the real seat rule, without decision D2.
 * Each round holds every row that can exist after that many sales, so fewer sales cannot be enough.
 */
export function findFewestSales(rowLabel: string, seatCount: number) {
  const labels = Array.from({ length: seatCount }, (_, index) => `${rowLabel}-${index + 1}`);
  // A row is written like "x..x........", where "x" is a sold seat.
  let rows = new Set(['.'.repeat(seatCount)]);

  for (let sales = 0; ; sales++) {
    const nextRows = new Set<string>();
    const blockedRows: string[] = [];

    for (const row of rows) {
      const bookable = labels.map((_, seat) => seat).filter((seat) => canBook(row, seat, labels));
      if (bookable.length === 0) blockedRows.push(row);
      for (const seat of bookable) nextRows.add(`${row.slice(0, seat)}x${row.slice(seat + 1)}`);
    }

    if (blockedRows.length > 0) {
      return {
        sales,
        arrangements: blockedRows
          .toSorted()
          .toReversed()
          .map((row) => labels.filter((_, seat) => row[seat] === 'x')),
      };
    }
    rows = nextRows;
  }
}

function canBook(row: string, seat: number, labels: string[]): boolean {
  if (row[seat] === 'x') return false;

  const seats = labels.map((label, id): RowSeat => ({ id, label, isTaken: row[id] === 'x' }));
  const violations = findViolations({
    rows: [seats],
    selectedSeatIds: new Set([seat]),
    maxSeats: 6,
    allowSplittingLastPair: false,
  });
  return violations.length === 0;
}
