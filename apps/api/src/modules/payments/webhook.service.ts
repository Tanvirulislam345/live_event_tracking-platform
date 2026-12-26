import { Inject, Injectable } from '@nestjs/common';
import { Clock } from '../../clock/clock.js';
import { toPoisha } from '../../common/units.js';
import type { Database, Transaction } from '../../database/database.js';
import { DATABASE } from '../../database/database.module.js';
import type { WebhookOutcome } from '../../database/schema/index.js';
import { changeBookingStatus } from '../bookings/booking-status.js';
import { endHolds, lockRowsOfBooking } from '../holds/holds.repository.js';
import { findExpiredHolds, isTaken } from '../holds/seat-availability.js';
import { joinLabels } from '../holds/seat-label.js';
import { TicketQueue } from '../tickets/ticket.queue.js';
import {
  findBooking,
  findPayment,
  insertWebhookEvent,
  readCurrentOwners,
  takeSeatsBack,
  updatePayment,
  type Booking,
  type Payment,
} from './payments.repository.js';
import type { WebhookInput } from './webhook.schema.js';

export interface WebhookResult {
  outcome: WebhookOutcome;
}

/** Decides what a webhook from the gateway changes. Its signature is already checked. */
@Injectable()
export class WebhookService {
  constructor(
    @Inject(DATABASE) private readonly database: Database,
    private readonly clock: Clock,
    private readonly ticketQueue: TicketQueue,
  ) {}

  /** The change and the stored event are saved together or not at all (checkpoint C3). */
  async receive(event: WebhookInput, rawBody: string): Promise<WebhookResult> {
    const { outcome, bookingId } = await this.database.transaction(async (tx) => {
      const bookingId = (await findPayment(tx, event.payment_ref))?.bookingId;
      const outcome = bookingId ? await this.applyEvent(tx, bookingId, event) : 'UNKNOWN_PAYMENT';

      await insertWebhookEvent(tx, {
        eventId: event.event_id,
        type: event.type,
        paymentReference: event.payment_ref,
        amountBdt: event.amount,
        rawBody,
        receivedAt: this.clock.now(),
        outcome,
      });

      return { outcome, bookingId };
    });

    // Only after the commit, so the worker always finds the booking paid.
    if (outcome === 'CONFIRMED' && bookingId) this.ticketQueue.request(bookingId);

    return { outcome };
  }

  private async applyEvent(
    tx: Transaction,
    bookingId: string,
    event: WebhookInput,
  ): Promise<WebhookOutcome> {
    // Everything that changes this booking waits here. Read again, because the wait may be long.
    await lockRowsOfBooking(tx, bookingId);
    const payment = await findPayment(tx, event.payment_ref);
    const booking = await findBooking(tx, bookingId);
    if (!payment || !booking) throw new Error(`Payment ${event.payment_ref} has no booking`);

    if (event.type === 'payment.succeeded') return this.applySuccess(tx, payment, booking, event);
    if (event.type === 'payment.failed') return this.applyFailure(tx, payment);
    return 'NO_CHANGE';
  }

  /** A failure counts only while nothing else is known, so it can never undo a success (TC-17). */
  private async applyFailure(tx: Transaction, payment: Payment): Promise<WebhookOutcome> {
    if (payment.status !== 'PENDING') return 'NO_CHANGE';

    await updatePayment(tx, payment.id, { status: 'FAILED', problem: null });
    return 'FAILED';
  }

  private async applySuccess(
    tx: Transaction,
    payment: Payment,
    booking: Booking,
    event: WebhookInput,
  ): Promise<WebhookOutcome> {
    // This money is already counted, so the event is a repeat.
    if (payment.status === 'SUCCEEDED' || payment.status === 'REFUND_DUE') return 'NO_CHANGE';

    if (toPoisha(event.amount) !== booking.payablePoisha) {
      const payableBdt = booking.payablePoisha / 100;
      const problem = `The gateway reported ${event.amount} BDT but the payable is ${payableBdt} BDT.`;
      await updatePayment(tx, payment.id, { status: 'AMOUNT_MISMATCH', problem });
      return 'AMOUNT_MISMATCH';
    }

    const problem = await this.confirmBooking(tx, booking);
    if (problem) {
      await updatePayment(tx, payment.id, { status: 'REFUND_DUE', problem });
      return 'REFUND_DUE';
    }

    await updatePayment(tx, payment.id, { status: 'SUCCEEDED', problem: null });
    return 'CONFIRMED';
  }

  /** Makes the booking PAID, or returns the reason why the money must go back. */
  private async confirmBooking(tx: Transaction, booking: Booking): Promise<string | null> {
    const at = this.clock.now();

    if (booking.paidAt) return 'The booking was already paid with another payment.';
    if (booking.status === 'RELEASED') return 'The seats were given back before the payment came.';

    // Decision D3. A booking that is still HELD owns its seats, even when its time is over.
    if (booking.status === 'EXPIRED') {
      const seats = await readCurrentOwners(tx, booking.id);
      const soldSeats = seats.filter((seat) => isTaken(seat, at)).map(({ label }) => label);

      if (soldSeats.length > 0) {
        return `The hold ended before the payment came. Now taken by someone else: ${joinLabels(soldSeats)}.`;
      }

      await endHolds(tx, findExpiredHolds(seats, at), 'EXPIRED', at);
      await takeSeatsBack(tx, booking.id);
    }

    const changed = await changeBookingStatus(tx, [booking.id], {
      from: booking.status,
      to: 'PAID',
      at,
    });
    if (changed.length === 0) throw new Error(`Booking ${booking.id} changed during its payment`);

    return null;
  }
}
