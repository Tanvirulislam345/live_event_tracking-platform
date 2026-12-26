import { describe, expect, it } from 'vitest';
import { findViolations, type RowSeat } from './seat-rules.js';

/** Builds rows such as { C: 12 } and marks some seats as taken. Seat ids are only unique numbers. */
function createVenue(rowSizes: Record<string, number>, taken: string[] = []) {
  let nextId = 1;
  const rows = Object.entries(rowSizes).map(([label, size]) =>
    Array.from({ length: size }, (_, index): RowSeat => {
      const seatLabel = `${label}-${index + 1}`;
      return { id: nextId++, label: seatLabel, isTaken: taken.includes(seatLabel) };
    }),
  );

  return (selected: string[], options: { allowSplittingLastPair?: boolean } = {}) =>
    findViolations({
      rows,
      selectedSeatIds: new Set(
        rows
          .flat()
          .filter((seat) => selected.includes(seat.label))
          .map((seat) => seat.id),
      ),
      maxSeats: 6,
      ...options,
    });
}

describe('seat rules', () => {
  it('TC-01 blocks 7 seats and allows 6', () => {
    const select = createVenue({ C: 12 });

    expect(select(['C-1', 'C-2', 'C-3', 'C-4', 'C-5', 'C-6', 'C-7'])).toEqual([
      {
        rule: 'MAX_SEATS',
        seats: ['C-1', 'C-2', 'C-3', 'C-4', 'C-5', 'C-6', 'C-7'],
        message: 'You can book at most 6 seats. You selected 7.',
      },
    ]);
    expect(select(['C-1', 'C-2', 'C-3', 'C-4', 'C-5', 'C-6'])).toEqual([]);
  });

  it('TC-02 blocks leaving C-5 alone and allows C-5 with C-6', () => {
    const select = createVenue({ C: 12 }, ['C-1', 'C-2', 'C-3', 'C-4']);

    expect(select(['C-6', 'C-7'])).toMatchObject([{ rule: 'LONELY_SEAT', seats: ['C-5'] }]);
    expect(select(['C-5', 'C-6'])).toEqual([]);
  });

  it('TC-03 lists D-1 and D-4 together', () => {
    const [violation, ...others] = createVenue({ D: 12 })(['D-2', 'D-3', 'D-5']);

    expect(others).toEqual([]);
    expect(violation).toMatchObject({ rule: 'LONELY_SEAT', seats: ['D-1', 'D-4'] });
    expect(violation?.message).toContain('leaves D-1 and D-4 alone');
  });

  it('TC-04 allows booking a seat that was already alone', () => {
    expect(createVenue({ F: 12 }, ['F-1', 'F-3'])(['F-2'])).toEqual([]);
  });

  it('does not blame the customer for a seat that was already alone', () => {
    expect(createVenue({ F: 12 }, ['F-1', 'F-3'])(['F-4', 'F-5'])).toEqual([]);
  });

  it('treats both ends of the row as walls', () => {
    const select = createVenue({ A: 10 });

    expect(select(['A-2', 'A-3'])).toMatchObject([{ seats: ['A-1'] }]);
    expect(select(['A-8', 'A-9'])).toMatchObject([{ seats: ['A-10'] }]);
  });

  it('checks each row alone, so the end of one row is not next to the start of another', () => {
    const select = createVenue({ A: 10, B: 10 }, ['A-9', 'B-1']);

    expect(select(['B-3', 'B-4'])).toMatchObject([{ seats: ['B-2'] }]);
    expect(select(['A-1', 'A-2', 'B-2', 'B-3'])).toEqual([]);
  });

  it('returns every broken rule at once', () => {
    const violations = createVenue({ C: 12 })(['C-2', 'C-3', 'C-4', 'C-5', 'C-6', 'C-7', 'C-8']);

    expect(violations.map(({ rule, seats }) => [rule, seats.length])).toEqual([
      ['MAX_SEATS', 7],
      ['LONELY_SEAT', 1],
    ]);
  });

  describe('decision D2: a free gap of exactly two seats', () => {
    const select = createVenue({ C: 12 }, ['C-1', 'C-2', 'C-5', 'C-6']);

    it('lets a customer take one of the two', () => {
      expect(select(['C-3'])).toEqual([]);
      expect(select(['C-4'])).toEqual([]);
    });

    it('blocks it under the plain rule', () => {
      expect(select(['C-3'], { allowSplittingLastPair: false })).toMatchObject([
        { seats: ['C-4'] },
      ]);
    });

    it('still blocks a gap of three, where a better choice exists', () => {
      const selectFromThree = createVenue({ C: 12 }, ['C-4']);

      expect(selectFromThree(['C-2'])).toMatchObject([{ seats: ['C-1', 'C-3'] }]);
      expect(selectFromThree(['C-1'])).toEqual([]);
    });
  });
});
