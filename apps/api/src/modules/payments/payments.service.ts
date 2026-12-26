import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Clock } from '../../clock/clock.js';
import type { Database } from '../../database/database.js';
import { DATABASE } from '../../database/database.module.js';
import { lockRowsOfBooking } from '../holds/holds.repository.js';
import { findBooking, findPendingPayment, insertPayment } from './payments.repository.js';

export interface StartedPayment {
  reference: string;
  amountPoisha: number;
  /** Address of the pay page on the API server. */
  payPagePath: string;
}

@Injectable()
export class PaymentsService {
  constructor(
    @Inject(DATABASE) private readonly database: Database,
    private readonly clock: Clock,
  ) {}

  /** Creates the payment that the customer completes at the gateway. It confirms nothing. */
  async start(customerId: number, bookingId: string): Promise<StartedPayment> {
    return this.database.transaction(async (tx) => {
      await lockRowsOfBooking(tx, bookingId);

      const at = this.clock.now();
      const booking = await findBooking(tx, bookingId);

      if (booking?.customerId !== customerId) throw new NotFoundException('Hold not found');
      if (booking.paidAt) throw new ConflictException('This booking is already paid.');
      if (booking.status !== 'HELD' || booking.expiresAt <= at) {
        throw new ConflictException('Your hold has ended. Please choose your seats again.');
      }

      // A double click gets the same payment, so the customer cannot pay twice by accident.
      const payment =
        (await findPendingPayment(tx, bookingId)) ??
        (await insertPayment(tx, { bookingId, reference: `PAY-${randomUUID()}`, createdAt: at }));

      return {
        reference: payment.reference,
        amountPoisha: booking.payablePoisha,
        payPagePath: `/fake-gateway/${payment.reference}`,
      };
    });
  }
}
