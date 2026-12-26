import { ConflictException, UnprocessableEntityException } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import type { SettableClock } from '../clock/settable-clock.js';
import type { HoldsService } from '../modules/holds/holds.service.js';
import type { PaymentsService } from '../modules/payments/payments.service.js';
import type { WebhookService } from '../modules/payments/webhook.service.js';
import type { Database } from './database.js';
import { users } from './schema/index.js';

const EVENT_SLUG = 'dhaka-winter-concert';
const CUSTOMER_EMAIL = 'customer@example.com';

/** Appendix B. The time is both the hold time and the payment time. No price is written here. */
export const SEED_BOOKINGS = [
  { name: 'B1', at: '2026-12-30T17:45:00Z', seats: ['A-1', 'A-2'], coupon: null },
  {
    name: 'B2',
    at: '2026-12-30T18:15:00Z',
    seats: ['C-1', 'C-2', 'C-3', 'C-4'],
    coupon: 'STAGE15',
  },
  { name: 'B3', at: '2026-12-31T17:59:59Z', seats: ['G-1', 'G-2', 'G-3'], coupon: 'STAGE15' },
  { name: 'B4', at: '2026-12-31T18:00:00Z', seats: ['G-4', 'G-5', 'G-6'], coupon: 'STAGE15' },
  {
    name: 'B5',
    at: '2027-01-09T18:00:00Z',
    seats: ['D-5', 'D-6', 'D-7', 'H-8'],
    coupon: 'STAGE15',
  },
  {
    name: 'B6',
    at: '2027-01-10T06:30:00Z',
    seats: ['A-3', 'A-4', 'A-5', 'A-6', 'A-7', 'A-8'],
    coupon: null,
  },
];

export interface SeedServices {
  database: Database;
  clock: SettableClock;
  holds: HoldsService;
  payments: PaymentsService;
  webhooks: WebhookService;
}

export interface SeedResult {
  name: string;
  result: string;
}

/** Books B1 to B6 with the same code that customers use. Running it again adds nothing. */
export async function seedBookings(services: SeedServices): Promise<SeedResult[]> {
  const [customer] = await services.database
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, CUSTOMER_EMAIL));

  if (!customer) throw new Error(`Create the account ${CUSTOMER_EMAIL} first`);

  const results: SeedResult[] = [];
  // One after another, because the order decides which seats are still free.
  for (const booking of SEED_BOOKINGS) {
    results.push({ name: booking.name, result: await book(services, customer.id, booking) });
  }
  return results;
}

async function book(
  { clock, holds, payments, webhooks }: SeedServices,
  customerId: number,
  { name, at, seats, coupon }: (typeof SEED_BOOKINGS)[number],
): Promise<string> {
  clock.set(at);

  try {
    // The fixed key makes a second run find the first booking.
    const hold = await holds.create(customerId, `seed-${name}`, {
      eventSlug: EVENT_SLUG,
      seats,
      coupon,
    });
    if (hold.status !== 'HELD') return 'already exists';

    const { reference, amountPoisha } = await payments.start(customerId, hold.id);
    const event = {
      event_id: `evt_seed_${name}`,
      type: 'payment.succeeded',
      payment_ref: reference,
      amount: amountPoisha / 100,
    };
    await webhooks.receive(event, JSON.stringify(event));

    return 'created';
  } catch (error) {
    // Somebody already uses these seats in this database. The other bookings still work.
    if (error instanceof ConflictException || error instanceof UnprocessableEntityException) {
      return `skipped. ${error.message}`;
    }
    throw error;
  }
}
