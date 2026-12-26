export interface RowSeat {
  id: number;
  label: string;
  /** Sold or held by someone right now. */
  isTaken: boolean;
}

export interface Violation {
  rule: 'MAX_SEATS' | 'LONELY_SEAT';
  seats: string[];
  message: string;
}

export interface SeatSelection {
  /** Every seat of each row that the selection touches, in seat order. */
  rows: RowSeat[][];
  selectedSeatIds: ReadonlySet<number>;
  maxSeats: number;
  /** Decision D2. Only the answer to Q6 turns this off. */
  allowSplittingLastPair?: boolean;
}

/** Returns every broken rule at once. An empty list means the selection is allowed. */
export function findViolations(selection: SeatSelection): Violation[] {
  return [findTooManySeats(selection), findLonelySeats(selection)].filter(
    (violation) => violation !== null,
  );
}

function findTooManySeats({ rows, selectedSeatIds, maxSeats }: SeatSelection): Violation | null {
  if (selectedSeatIds.size <= maxSeats) return null;

  const selectedSeats = rows.flat().filter((seat) => selectedSeatIds.has(seat.id));

  return {
    rule: 'MAX_SEATS',
    seats: selectedSeats.map((seat) => seat.label),
    message: `You can book at most ${maxSeats} seats. You selected ${selectedSeatIds.size}.`,
  };
}

function findLonelySeats(selection: SeatSelection): Violation | null {
  const seats = selection.rows
    .flatMap((row) => findNewLonelySeats(row, selection))
    .map((seat) => seat.label);

  if (seats.length === 0) return null;

  return {
    rule: 'LONELY_SEAT',
    seats,
    message: `Your selection leaves ${joinLabels(seats)} alone. Please choose seats without a single gap.`,
  };
}

function findNewLonelySeats(
  row: RowSeat[],
  { selectedSeatIds, allowSplittingLastPair = true }: SeatSelection,
): RowSeat[] {
  const freeBefore = row.map((seat) => !seat.isTaken);
  const freeAfter = row.map((seat) => !seat.isTaken && !selectedSeatIds.has(seat.id));

  return row.filter((_, index) => {
    if (!isLonely(freeAfter, index)) return false;

    const gapBefore = getGapSize(freeBefore, index);
    const wasAlreadyLonely = gapBefore === 1;
    const isLastPair = gapBefore === 2;

    return !wasAlreadyLonely && !(allowSplittingLastPair && isLastPair);
  });
}

function isLonely(free: boolean[], index: number): boolean {
  return getGapSize(free, index) === 1;
}

/** Counts the free seats side by side around this seat. A taken seat or a wall ends the gap. */
function getGapSize(free: boolean[], index: number): number {
  if (!free[index]) return 0;

  let start = index;
  let end = index;
  while (free[start - 1]) start--;
  while (free[end + 1]) end++;

  return end - start + 1;
}

/** ["D-1", "D-4"] becomes "D-1 and D-4". */
function joinLabels(labels: string[]): string {
  return new Intl.ListFormat('en-GB').format(labels);
}
