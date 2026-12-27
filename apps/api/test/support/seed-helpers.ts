import { seedBookings } from '../../src/database/seed-bookings.js';
import { HoldsService } from '../../src/modules/holds/holds.service.js';
import { PaymentsService } from '../../src/modules/payments/payments.service.js';
import { WebhookService } from '../../src/modules/payments/webhook.service.js';
import type { TestApp } from './test-app.js';

/** Books B1 to B6 of Appendix B with the real services of the running API. */
export function seedAppendixB({ app, database, clock }: TestApp) {
  return seedBookings({
    database,
    clock,
    holds: app.get(HoldsService, { strict: false }),
    payments: app.get(PaymentsService, { strict: false }),
    webhooks: app.get(WebhookService, { strict: false }),
  });
}

/** Question Q4: B2 gives back C-3 and C-4. The clock stays at that second. */
export async function cancelSeatsOfB2(api: TestApp, bookingId: string) {
  api.clock.set('2027-01-12T13:00:01Z');

  return api.request(`/bookings/${bookingId}/cancellations`, {
    method: 'POST',
    headers: {
      ...(await api.signIn('customer@example.com')),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ seats: ['C-3', 'C-4'] }),
  });
}
