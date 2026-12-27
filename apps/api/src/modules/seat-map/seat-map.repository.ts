import { and, asc, eq, inArray, isNull } from 'drizzle-orm';
import type { Database, Executor } from '../../database/database.js';
import {
  bookings,
  bookingSeats,
  events,
  seatRows,
  seats,
  sections,
} from '../../database/schema/index.js';
import type { SessionUser } from '../auth/session-user.js';

const EVENT_FIELDS = {
  slug: events.slug,
  name: events.name,
  startsAt: events.startsAt,
  timeZone: events.timeZone,
};

/** Customers may see every event that is not hidden and organizers only their own. */
function isVisibleTo(user: SessionUser) {
  return user.role === 'organizer' ? eq(events.organizerId, user.id) : eq(events.isHidden, false);
}

export function readVisibleEvents(executor: Executor, user: SessionUser) {
  return executor
    .select(EVENT_FIELDS)
    .from(events)
    .where(isVisibleTo(user))
    .orderBy(asc(events.startsAt), asc(events.id));
}

/** Returns nothing for the event of another organizer, so it looks like it does not exist. */
export async function findVisibleEvent(executor: Executor, user: SessionUser, slug: string) {
  const [event] = await executor
    .select({
      ...EVENT_FIELDS,
      id: events.id,
      maxSeatsPerBooking: events.maxSeatsPerBooking,
      version: events.seatMapVersion,
    })
    .from(events)
    .where(and(eq(events.slug, slug), isVisibleTo(user)));

  return event;
}

/** Every seat of the event in map order, with its current owner. */
export function readSeatsOfEvent(executor: Executor, eventId: number) {
  return executor
    .select({
      sectionId: sections.id,
      section: sections.name,
      pricePoisha: sections.pricePoisha,
      row: seatRows.label,
      number: seats.number,
      owner: { bookingId: bookings.id, status: bookings.status, expiresAt: bookings.expiresAt },
    })
    .from(sections)
    .innerJoin(seatRows, eq(seatRows.sectionId, sections.id))
    .innerJoin(seats, eq(seats.rowId, seatRows.id))
    .leftJoin(bookingSeats, and(eq(bookingSeats.seatId, seats.id), isNull(bookingSeats.releasedAt)))
    .leftJoin(bookings, eq(bookings.id, bookingSeats.bookingId))
    .where(eq(sections.eventId, eventId))
    .orderBy(asc(sections.position), asc(seatRows.position), asc(seats.number));
}

export function readVersions(database: Database, slugs: string[]) {
  return database
    .select({ eventSlug: events.slug, version: events.seatMapVersion })
    .from(events)
    .where(inArray(events.slug, slugs));
}
