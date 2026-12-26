import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Clock } from '../../clock/clock.js';
import type { Database, Executor } from '../../database/database.js';
import { DATABASE } from '../../database/database.module.js';
import type { BookingStatus } from '../../database/schema/index.js';
import { changeBookingStatus } from '../bookings/booking-status.js';
import { lockRowsOfBooking } from '../holds/holds.repository.js';
import { joinLabels } from '../holds/seat-label.js';
import { calculateSeatRefund, findRefundBps } from '../pricing/refund.js';
import { recordSeatChange } from '../seat-map/record-seat-change.js';
import { SeatMapPublisher } from '../seat-map/seat-map.publisher.js';
import {
  countRemainingSeats,
  findOwnBooking,
  insertRefunds,
  readBookedSeats,
  readRefundTiers,
  releaseSeats,
} from './cancellations.repository.js';

export interface RefundSummary {
  refundBps: number;
  refundPoisha: number;
  seats: { label: string; netPoisha: number; refundPoisha: number }[];
}

export interface CancelledBooking extends RefundSummary {
  status: BookingStatus;
}

interface CancellationRequest {
  customerId: number;
  bookingId: string;
  /** Seat names like "C-1". */
  labels: string[];
}

@Injectable()
export class CancellationsService {
  constructor(
    @Inject(DATABASE) private readonly database: Database,
    private readonly clock: Clock,
    private readonly seatMap: SeatMapPublisher,
  ) {}

  /** Shows the refund before the customer decides. It locks nothing and saves nothing. */
  async preview(request: CancellationRequest): Promise<RefundSummary> {
    const { seats, refundBps } = await this.calculateRefund(
      this.database,
      request,
      this.clock.now(),
    );

    return summarize(seats, refundBps);
  }

  /** Refunds the seats and puts them back on sale. Everything happens in one transaction. */
  async cancel(request: CancellationRequest): Promise<CancelledBooking> {
    const { result, change } = await this.database.transaction(async (tx) => {
      await lockRowsOfBooking(tx, request.bookingId);

      // Read the clock after the lock. The refund depends on the second in which it happens.
      const at = this.clock.now();
      const { booking, seats, refundBps } = await this.calculateRefund(tx, request, at);

      await insertRefunds(
        tx,
        seats.map(({ bookingSeatId, refundPoisha }) => ({
          bookingSeatId,
          refundBps,
          amountPoisha: refundPoisha,
          createdAt: at,
        })),
      );
      await releaseSeats(
        tx,
        seats.map(({ bookingSeatId }) => bookingSeatId),
        at,
      );

      const remainingSeats = await countRemainingSeats(tx, booking.id);
      const status: BookingStatus = remainingSeats === 0 ? 'CANCELLED' : 'PARTIALLY_CANCELLED';

      // The second partial cancellation of a booking keeps the status it already has.
      if (booking.status !== status) {
        const changed = await changeBookingStatus(tx, [booking.id], {
          from: booking.status,
          to: status,
          at,
        });
        if (changed.length === 0) throw new Error(`Booking ${booking.id} changed while cancelling`);
      }

      return {
        result: { status, ...summarize(seats, refundBps) },
        change: await recordSeatChange(tx, booking.eventId, [booking.id], at),
      };
    });

    this.seatMap.publish(change);
    return result;
  }

  /** Checks that the seats can be cancelled at this moment and calculates the refund of each one. */
  private async calculateRefund(
    executor: Executor,
    { customerId, bookingId, labels }: CancellationRequest,
    at: Date,
  ) {
    const booking = await findOwnBooking(executor, customerId, bookingId);
    if (!booking) throw new NotFoundException('Booking not found');

    if (['HELD', 'EXPIRED', 'RELEASED'].includes(booking.status)) {
      throw new ConflictException('Only a paid booking can be cancelled.');
    }
    if (booking.eventStartsAt <= at) {
      throw new UnprocessableEntityException('The event has started, so nothing can be cancelled.');
    }

    const bookedSeats = await readBookedSeats(executor, bookingId);
    const unknown = labels.filter((label) => !bookedSeats.some((seat) => seat.label === label));
    if (unknown.length > 0) {
      throw new BadRequestException(`This booking has no seat ${joinLabels(unknown)}`);
    }

    const chosenSeats = bookedSeats.filter(({ label }) => labels.includes(label));
    const cancelled = chosenSeats.filter((seat) => seat.isCancelled).map(({ label }) => label);
    if (cancelled.length > 0) {
      throw new ConflictException(`Already cancelled: ${joinLabels(cancelled)}.`);
    }

    const cancellation = {
      eventStartsAt: booking.eventStartsAt,
      cancelledAt: at,
      tiers: await readRefundTiers(executor, booking.eventId),
    };

    return {
      booking,
      refundBps: findRefundBps(cancellation),
      seats: chosenSeats.map((seat) => ({
        ...seat,
        refundPoisha: calculateSeatRefund(seat.netPoisha, cancellation),
      })),
    };
  }
}

type RefundedSeat = RefundSummary['seats'][number];

function summarize(seats: RefundedSeat[], refundBps: number): RefundSummary {
  return {
    refundBps,
    refundPoisha: seats.reduce((total, seat) => total + seat.refundPoisha, 0),
    seats: seats.map(({ label, netPoisha, refundPoisha }) => ({ label, netPoisha, refundPoisha })),
  };
}
