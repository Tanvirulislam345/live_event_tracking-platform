import { Inject, Injectable } from '@nestjs/common';
import { and, asc, eq, inArray, isNull } from 'drizzle-orm';
import { Clock } from '../../clock/clock.js';
import type { Database } from '../../database/database.js';
import { DATABASE } from '../../database/database.module.js';
import { bookings, bookingSeats, tickets } from '../../database/schema/index.js';

const MAX_TICKETS_PER_RUN = 1_000;

@Injectable()
export class TicketsService {
  constructor(
    @Inject(DATABASE) private readonly database: Database,
    private readonly clock: Clock,
  ) {}

  /**
   * Creates the tickets that paid seats do not have yet, for one booking or for all of them.
   * Running it twice is safe, also at the same moment. Returns how many tickets it created.
   */
  async createMissing(bookingId?: string): Promise<number> {
    const seatsWithoutTicket = await this.database
      .select({ bookingSeatId: bookingSeats.id })
      .from(bookingSeats)
      .innerJoin(bookings, eq(bookings.id, bookingSeats.bookingId))
      .leftJoin(tickets, eq(tickets.bookingSeatId, bookingSeats.id))
      .where(
        and(
          inArray(bookings.status, ['PAID', 'PARTIALLY_CANCELLED']),
          isNull(bookingSeats.releasedAt),
          isNull(tickets.id),
          bookingId ? eq(bookings.id, bookingId) : undefined,
        ),
      )
      .orderBy(asc(bookingSeats.id))
      .limit(MAX_TICKETS_PER_RUN);

    if (seatsWithoutTicket.length === 0) return 0;

    const createdAt = this.clock.now();
    const created = await this.database
      .insert(tickets)
      .values(seatsWithoutTicket.map((seat) => ({ ...seat, createdAt })))
      // Another run was faster for this seat.
      .onConflictDoNothing({ target: tickets.bookingSeatId })
      .returning({ id: tickets.id });

    return created.length;
  }
}
