import { describe, expect, it } from 'vitest';
import { bookingStatus } from '../../database/schema/index.js';
import { canChangeStatus } from './booking-status.js';

describe('booking status', () => {
  it('D4 allows exactly these moves', () => {
    const statuses = bookingStatus.enumValues;
    const allowed = statuses.flatMap((from) =>
      statuses.filter((to) => canChangeStatus(from, to)).map((to) => `${from} > ${to}`),
    );

    expect(allowed.sort()).toEqual([
      'EXPIRED > PAID',
      'HELD > EXPIRED',
      'HELD > PAID',
      'HELD > RELEASED',
      'PAID > CANCELLED',
      'PAID > PARTIALLY_CANCELLED',
      'PARTIALLY_CANCELLED > CANCELLED',
    ]);
  });
});
