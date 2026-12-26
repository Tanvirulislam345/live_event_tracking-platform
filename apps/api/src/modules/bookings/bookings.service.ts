import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Clock } from '../../clock/clock.js';
import type { Database } from '../../database/database.js';
import { DATABASE } from '../../database/database.module.js';
import { getCurrentStatus } from './booking-status.js';
import {
  findBookingOfCustomer,
  readBookingsOfCustomer,
  readPaymentsOfBooking,
  readSeatsOfBookings,
} from './bookings.repository.js';

/** Shows customers their own bookings. It changes nothing. */
@Injectable()
export class BookingsService {
  constructor(
    @Inject(DATABASE) private readonly database: Database,
    private readonly clock: Clock,
  ) {}

  async list(customerId: number) {
    const at = this.clock.now();
    const found = await readBookingsOfCustomer(this.database, customerId, at);
    const seats = await readSeatsOfBookings(
      this.database,
      found.map(({ id }) => id),
    );
    const seatsByBooking = Map.groupBy(seats, ({ bookingId }) => bookingId);

    return found.map((booking) => ({
      ...booking,
      status: getCurrentStatus(booking, at),
      seats: (seatsByBooking.get(booking.id) ?? []).map(({ label }) => label),
    }));
  }

  /** Reads everything at one moment, so the booking and its payments always fit together. */
  async get(customerId: number, bookingId: string) {
    return this.database.transaction(
      async (tx) => {
        const booking = await findBookingOfCustomer(tx, customerId, bookingId);
        if (!booking) throw new NotFoundException('Booking not found');

        const seats = await readSeatsOfBookings(tx, [bookingId]);
        const payments = await readPaymentsOfBooking(tx, bookingId);
        const serverTime = this.clock.now();

        return {
          ...booking,
          status: getCurrentStatus(booking, serverTime),
          seats: seats.map(({ label, section, netPoisha, ticketId, refund }) => ({
            label,
            section,
            netPoisha,
            ticketId,
            refund,
          })),
          payments,
          /** The browser counts down with this time and not with its own clock. */
          serverTime,
        };
      },
      { isolationLevel: 'repeatable read', accessMode: 'read only' },
    );
  }
}

export type BookingSummary = Awaited<ReturnType<BookingsService['list']>>[number];
export type BookingDetails = Awaited<ReturnType<BookingsService['get']>>;
