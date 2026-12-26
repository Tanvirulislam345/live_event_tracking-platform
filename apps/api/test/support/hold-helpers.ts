import { sql } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { vi } from 'vitest';
import { users } from '../../src/database/schema/index.js';
import { loadVenue } from '../../src/database/venue/load-venue.js';
import { readVenueFile } from '../../src/database/venue/read-venue-file.js';
import type { Hold } from '../../src/modules/holds/holds.repository.js';
import type { Violation } from '../../src/modules/holds/seat-rules.js';
import type { TestApp } from './test-app.js';

export const EVENT = 'dhaka-winter-concert';

export type Customer = { Cookie: string };

export interface HoldError {
  message: string;
  violations: Violation[];
}

export async function loadAppendixA({ database }: TestApp): Promise<void> {
  await loadVenue(database, await readVenueFile(`venues/${EVENT}.json`));
}

/** Creates customers and signs them in without the slow password check. */
export async function createCustomers({ database, signInAs }: TestApp, count: number) {
  const created = await database
    .insert(users)
    .values(
      Array.from({ length: count }, () => ({
        email: `${randomUUID()}@example.com`,
        name: 'Customer',
        role: 'customer' as const,
      })),
    )
    .returning();

  return Promise.all(created.map((user): Promise<Customer> => signInAs(user)));
}

export async function hold(
  api: TestApp,
  customer: Customer,
  seats: string[],
  options: { key?: string; coupon?: string; eventSlug?: string } = {},
) {
  const response = await api.request('/holds', {
    method: 'POST',
    headers: {
      ...customer,
      'Content-Type': 'application/json',
      'Idempotency-Key': options.key ?? randomUUID(),
    },
    body: JSON.stringify({
      eventSlug: options.eventSlug ?? EVENT,
      seats,
      coupon: options.coupon,
    }),
  });

  const body: unknown = await response.json();
  return { status: response.status, hold: body as Hold, error: body as HoldError };
}

/** Empties the venue. Tests use it between two scenarios. */
export async function removeBookings({ database }: TestApp): Promise<void> {
  // A running worker may read these tables at the same moment. PostgreSQL can then refuse the
  // truncate because of a deadlock, so it is tried again.
  await vi.waitFor(
    () =>
      database.execute(
        sql`truncate refunds, tickets, webhook_events, payments, booking_seats, bookings`,
      ),
    { timeout: 5_000 },
  );
}

/** The names of the seats that have an owner right now. */
export async function readOwnedSeats({ database }: TestApp): Promise<string[]> {
  const { rows } = await database.execute<{ label: string }>(sql`
    select r.label || '-' || s.number as label
    from booking_seats bs
    join seats s on s.id = bs.seat_id
    join seat_rows r on r.id = s.row_id
    where bs.released_at is null
    order by r.position, s.number
  `);

  return rows.map(({ label }) => label);
}
