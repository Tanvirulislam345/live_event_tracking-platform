import { integer, pgTable, timestamp, uuid } from 'drizzle-orm/pg-core';
import { bookingSeats } from './bookings.js';

/** One ticket for one paid seat. It is valid while the booking still owns that seat. */
export const tickets = pgTable('tickets', {
  // Random, so nobody can guess the code of another ticket.
  id: uuid('id').primaryKey().defaultRandom(),
  // Unique: however often the ticket job runs, a seat gets one ticket.
  bookingSeatId: integer('booking_seat_id')
    .notNull()
    .unique()
    .references(() => bookingSeats.id),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
});
