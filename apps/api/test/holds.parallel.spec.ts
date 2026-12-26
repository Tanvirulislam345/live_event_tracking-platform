import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { bookings } from '../src/database/schema/index.js';
import {
  createCustomers,
  hold,
  loadAppendixA,
  readOwnedSeats,
  removeBookings,
  type Customer,
} from './support/hold-helpers.js';
import { createTestApp, type TestApp } from './support/test-app.js';

const REPEATS = 20;

/** 50 real database connections, so 50 requests really run at the same time. */
describe('holding seats in parallel', () => {
  let api: TestApp;
  let customers: Customer[];

  beforeAll(async () => {
    api = await createTestApp({ env: { DATABASE_POOL_SIZE: 50 } });
    await loadAppendixA(api);
    customers = await createCustomers(api, 50);
  });
  beforeEach(() => removeBookings(api));
  afterAll(() => api.close());

  it('TC-05 gives C-1 and C-2 to exactly one of 50 customers', async () => {
    const results = await Promise.all(
      customers.map((customer) => hold(api, customer, ['C-1', 'C-2'])),
    );
    const losers = results.filter(({ status }) => status === 409);

    expect(results.filter(({ status }) => status === 201)).toHaveLength(1);
    expect(losers).toHaveLength(49);
    for (const { error } of losers) {
      expect(error.violations).toMatchObject([{ rule: 'SEAT_TAKEN', seats: ['C-1', 'C-2'] }]);
    }
    expect(await api.database.$count(bookings)).toBe(1);
  });

  async function race(first: string[], second: string[]) {
    await removeBookings(api);
    const results = await Promise.all([
      hold(api, customers[0]!, first),
      hold(api, customers[1]!, second),
    ]);
    return results.map(({ status }) => status).sort();
  }

  it('TC-06 never leaves E-3 alone', async () => {
    for (let round = 0; round < REPEATS; round++) {
      expect(await race(['E-1', 'E-2'], ['E-4', 'E-5'])).toEqual([201, 422]);
      expect([
        ['E-1', 'E-2'],
        ['E-4', 'E-5'],
      ]).toContainEqual(await readOwnedSeats(api));
    }
  });

  it('TC-07 has one winner and no deadlock for the same seats in opposite order', async () => {
    for (let round = 0; round < REPEATS; round++) {
      expect(await race(['C-1', 'C-2', 'C-3'], ['C-3', 'C-2', 'C-1'])).toEqual([201, 409]);
    }
  });

  it('has no deadlock when the selections cover several rows in opposite order', async () => {
    for (let round = 0; round < REPEATS; round++) {
      expect(await race(['C-1', 'D-1', 'E-1'], ['E-1', 'D-1', 'C-1'])).toEqual([201, 409]);
    }
  });

  it('lets two requests end the same expired holds at the same moment', async () => {
    for (let round = 0; round < REPEATS; round++) {
      await removeBookings(api);
      api.clock.set('2026-12-30T12:00:00+06:00');
      await hold(api, customers[2]!, ['C-1', 'G-1']);
      await hold(api, customers[3]!, ['C-2', 'G-2']);

      api.clock.set('2026-12-30T12:08:00+06:00');
      const results = await Promise.all([
        hold(api, customers[0]!, ['C-1', 'C-2']),
        hold(api, customers[1]!, ['G-1', 'G-2']),
      ]);

      expect(results.map(({ status }) => status)).toEqual([201, 201]);
      expect(await readOwnedSeats(api)).toEqual(['C-1', 'C-2', 'G-1', 'G-2']);
    }
  });
});
