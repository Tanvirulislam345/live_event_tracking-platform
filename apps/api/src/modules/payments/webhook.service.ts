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
import { recordSeatChange } from '../seat-map/record-seat-change.js';
import { SeatMapPublisher } from '../seat-map/seat-map.publisher.js';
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

/** What one event did. `confirmed` names the bookings whose seats must change on the open maps. */
interface Applied {
  outcome: WebhookOutcome;
  confirmed?: { eventId: number; bookingIds: string[] };
}

interface Confirmation {
  problem: string | null;
  /** Expired holds of other customers that this payment ended. */
  endedIds: string[];
}

/** Decides what a webhook from the gateway changes. Its signature is already checked. */
@Injectable()
export class WebhookService {
  constructor(
    @Inject(DATABASE) private readonly database: Database,
    private readonly clock: Clock,
    private readonly ticketQueue: TicketQueue,
    private readonly seatMap: SeatMapPublisher,
  ) {}

  /** The change and the stored event are saved together or not at all (checkpoint C3). */
  async receive(event: WebhookInput, rawBody: string): Promise<WebhookResult> {
    const { outcome, bookingId, change } = await this.database.transaction(async (tx) => {
      const bookingId = (await findPayment(tx, event.payment_ref))?.bookingId;
      const { outcome, confirmed }: Applied = bookingId
        ? await this.applyEvent(tx, bookingId, event)
        : { outcome: 'UNKNOWN_PAYMENT' };
      const at = this.clock.now();

      await insertWebhookEvent(tx, {
        eventId: event.event_id,
        type: event.type,
        paymentReference: event.payment_ref,
        amountBdt: event.amount,
        rawBody,
        receivedAt: at,
        outcome,
      });

      const change = confirmed
        ? await recordSeatChange(tx, confirmed.eventId, confirmed.bookingIds, at)
        : null;

      return { outcome, bookingId, change };
    });

    this.seatMap.publish(change);

    // Only after the commit, so the worker always finds the booking paid.
    if (outcome === 'CONFIRMED' && bookingId) this.ticketQueue.request(bookingId);

    return { outcome };
  }

  private async applyEvent(
    tx: Transaction,
    bookingId: string,
    event: WebhookInput,
  ): Promise<Applied> {
    // Everything that changes this booking waits here. Read again, because the wait may be long.
    await lockRowsOfBooking(tx, bookingId);
    const payment = await findPayment(tx, event.payment_ref);
    const booking = await findBooking(tx, bookingId);
    if (!payment || !booking) throw new Error(`Payment ${event.payment_ref} has no booking`);

    if (event.type === 'payment.succeeded') return this.applySuccess(tx, payment, booking, event);
    if (event.type === 'payment.failed') return this.applyFailure(tx, payment);
    return { outcome: 'NO_CHANGE' };
  }

  /** A failure counts only while nothing else is known, so it can never undo a success (TC-17). */
  private async applyFailure(tx: Transaction, payment: Payment): Promise<Applied> {
    if (payment.status !== 'PENDING') return { outcome: 'NO_CHANGE' };

    await updatePayment(tx, payment.id, { status: 'FAILED', problem: null });
    return { outcome: 'FAILED' };
  }

  private async applySuccess(
    tx: Transaction,
    payment: Payment,
    booking: Booking,
    event: WebhookInput,
  ): Promise<Applied> {
    // This money is already counted, so the event is a repeat.
    if (payment.status === 'SUCCEEDED' || payment.status === 'REFUND_DUE') {
      return { outcome: 'NO_CHANGE' };
    }

    if (toPoisha(event.amount) !== booking.payablePoisha) {
      const payableBdt = booking.payablePoisha / 100;
      const problem = `The gateway reported ${event.amount} BDT but the payable is ${payableBdt} BDT.`;
      await updatePayment(tx, payment.id, { status: 'AMOUNT_MISMATCH', problem });
      return { outcome: 'AMOUNT_MISMATCH' };
    }

    const { problem, endedIds } = await this.confirmBooking(tx, booking);
    if (problem) {
      await updatePayment(tx, payment.id, { status: 'REFUND_DUE', problem });
      return { outcome: 'REFUND_DUE' };
    }

    await updatePayment(tx, payment.id, { status: 'SUCCEEDED', problem: null });
    return {
      outcome: 'CONFIRMED',
      confirmed: { eventId: booking.eventId, bookingIds: [booking.id, ...endedIds] },
    };
  }

  /** Makes the booking PAID, or returns the problem that sends the money back. */
  private async confirmBooking(tx: Transaction, booking: Booking): Promise<Confirmation> {
    const at = this.clock.now();
    let endedIds: string[] = [];

    if (booking.paidAt) return refund('The booking was already paid with another payment.');
    if (booking.status === 'RELEASED') {
      return refund('The seats were given back before the payment came.');
    }

    // Decision D3. A booking that is still HELD owns its seats, even when its time is over.
    if (booking.status === 'EXPIRED') {
      const seats = await readCurrentOwners(tx, booking.id);
      const soldSeats = seats.filter((seat) => isTaken(seat, at)).map(({ label }) => label);

      if (soldSeats.length > 0) {
        return refund(
          `The hold ended before the payment came. Now taken by someone else: ${joinLabels(soldSeats)}.`,
        );
      }

      endedIds = await endHolds(tx, findExpiredHolds(seats, at), 'EXPIRED', at);
      await takeSeatsBack(tx, booking.id);
    }

    const changed = await changeBookingStatus(tx, [booking.id], {
      from: booking.status,
      to: 'PAID',
      at,
    });
    if (changed.length === 0) throw new Error(`Booking ${booking.id} changed during its payment`);

    return { problem: null, endedIds };
  }
}

function refund(problem: string): Confirmation {
  return { problem, endedIds: [] };
}
