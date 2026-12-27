import { and, asc, eq, getTableColumns, isNotNull, sql } from 'drizzle-orm';
import type { PgTable } from 'drizzle-orm/pg-core';
import { randomUUID } from 'node:crypto';
import { loadPromotions } from '../../modules/pricing/load-promotions.js';
import { priceBooking, type SeatToPrice } from '../../modules/pricing/price-booking.js';
import { calculateSeatRefund, findRefundBps } from '../../modules/pricing/refund.js';
import type { Database, Transaction } from '../database.js';
import {
  bookings,
  bookingSeats,
  events,
  payments,
  refunds,
  refundTiers,
  seatRows,
  seats,
  sections,
  users,
  type BookingStatus,
} from '../schema/index.js';
import { loadVenue } from '../venue/load-venue.js';
import { buildLargeVenue, LARGE_EVENT_SLUG, SECTION_COUNT } from './large-venue.js';

/** The seats of one booking after another, again and again. Every booking has 2.4 on average. */
const BOOKING_SIZES = [2, 1, 4, 2, 3];
const SEATS_PER_ROUND = BOOKING_SIZES.reduce((total, size) => total + size, 0);
const BOOKINGS_PER_CUSTOMER = 5;
/** The first seat of every 19th booking is cancelled. 19 reaches every section and booking size. */
const CANCEL_EVERY = 19;

const SALE_START = Date.parse('2026-10-01T00:00:00+06:00');
const SALE_END = Date.parse('2026-12-30T00:00:00+06:00');
const MS_PER_MINUTE = 60_000;

const BATCH_SIZE = 5_000;

type Event = typeof events.$inferSelect;

/**
 * Creates a hidden event with many paid bookings. It writes to the tables directly, because
 * 200,000 real holds and webhooks would take very long. The prices still come from the engine.
 */
export async function seedLargeEvent(
  database: Database,
  bookingCount: number,
): Promise<'created' | 'already-exists'> {
  // Everything or nothing, so a stopped run can simply start again.
  const result = await database.transaction(async (tx) => {
    // Bookings take the sections in turns, so each one sells about the same number of seats.
    const rounds = Math.ceil(bookingCount / (BOOKING_SIZES.length * SECTION_COUNT));
    const venue = buildLargeVenue(rounds * SEATS_PER_ROUND);
    if ((await loadVenue(tx, venue)) === 'already-exists') return 'already-exists';

    const [event] = await tx.select().from(events).where(eq(events.slug, LARGE_EVENT_SLUG));
    await insertBookings(tx, event!, bookingCount);
    await insertTickets(tx, event!.id);
    await insertRefunds(tx, event!);
    return 'created';
  });

  // PostgreSQL does this by itself after a while. Doing it now makes the first report fast too.
  await database.execute(
    sql`vacuum analyze users, seats, bookings, booking_seats, payments, tickets, refunds`,
  );
  return result;
}

async function insertBookings(tx: Transaction, event: Event, bookingCount: number) {
  const takeSeats = createSeatPicker(await readSeatsBySection(tx, event.id));
  const promotions = await loadPromotions(tx, event.id);
  const customerIds = await insertCustomers(tx, Math.ceil(bookingCount / BOOKINGS_PER_CUSTOMER));

  function buildBooking(index: number) {
    const paidAt = new Date(
      SALE_START + Math.floor(((SALE_END - SALE_START) * index) / bookingCount),
    );
    const createdAt = new Date(paidAt.getTime() - 2 * MS_PER_MINUTE);
    const { seats: pricedSeats, ...price } = priceBooking({
      seats: takeSeats(index % SECTION_COUNT, BOOKING_SIZES[index % BOOKING_SIZES.length]!),
      promotions,
      coupon: null,
      at: createdAt,
      fees: event,
    });

    const id = randomUUID();
    const hasCancelledSeat = index % CANCEL_EVERY === 0;
    const cancelledAt = new Date(paidAt.getTime() + 60 * MS_PER_MINUTE);

    return {
      booking: {
        ...price,
        id,
        eventId: event.id,
        customerId: customerIds[index % customerIds.length]!,
        status: getStatus(hasCancelledSeat, pricedSeats.length),
        createdAt,
        expiresAt: new Date(createdAt.getTime() + event.holdMinutes * MS_PER_MINUTE),
        paidAt,
        idempotencyKey: `large-event-${index}`,
        requestFingerprint: 'large-event',
      },
      seats: pricedSeats.map((seat, position) => ({
        bookingId: id,
        seatId: seat.id,
        sectionId: seat.sectionId,
        netPoisha: seat.netPoisha,
        releasedAt: hasCancelledSeat && position === 0 ? cancelledAt : null,
      })),
      payment: {
        bookingId: id,
        reference: `LARGE-${index}`,
        status: 'SUCCEEDED' as const,
        createdAt,
      },
    };
  }

  for (let start = 0; start < bookingCount; start += BATCH_SIZE) {
    const length = Math.min(BATCH_SIZE, bookingCount - start);
    const batch = Array.from({ length }, (_, offset) => buildBooking(start + offset));

    await insertMany(
      tx,
      bookings,
      batch.map(({ booking }) => booking),
    );
    await insertMany(
      tx,
      payments,
      batch.map(({ payment }) => payment),
    );
    await insertMany(
      tx,
      bookingSeats,
      batch.flatMap((booking) => booking.seats),
    );
  }
}

async function insertTickets(tx: Transaction, eventId: number) {
  await tx.execute(sql`
    insert into tickets (booking_seat_id, created_at)
    select bs.id, b.paid_at
    from booking_seats bs
    join bookings b on b.id = bs.booking_id
    where b.event_id = ${eventId}
  `);
}

async function insertRefunds(tx: Transaction, event: Event) {
  const tiers = await tx.select().from(refundTiers).where(eq(refundTiers.eventId, event.id));
  const cancelledSeats = await tx
    .select({
      id: bookingSeats.id,
      netPoisha: bookingSeats.netPoisha,
      cancelledAt: sql`${bookingSeats.releasedAt}`.mapWith(bookingSeats.releasedAt),
    })
    .from(bookingSeats)
    .innerJoin(bookings, eq(bookings.id, bookingSeats.bookingId))
    .where(and(eq(bookings.eventId, event.id), isNotNull(bookingSeats.releasedAt)));

  await insertMany(
    tx,
    refunds,
    cancelledSeats.map(({ id, netPoisha, cancelledAt }) => {
      const cancellation = { eventStartsAt: event.startsAt, cancelledAt, tiers };
      return {
        bookingSeatId: id,
        refundBps: findRefundBps(cancellation),
        amountPoisha: calculateSeatRefund(netPoisha, cancellation),
        createdAt: cancelledAt,
      };
    }),
  );
}

function getStatus(hasCancelledSeat: boolean, seatCount: number): BookingStatus {
  if (!hasCancelledSeat) return 'PAID';
  return seatCount === 1 ? 'CANCELLED' : 'PARTIALLY_CANCELLED';
}

/** These customers have no password, so nobody can sign in as one of them. */
async function insertCustomers(tx: Transaction, count: number): Promise<number[]> {
  const emails = Array.from({ length: count }, (_, index) => `buyer${index + 1}@example.com`);
  await insertMany(
    tx,
    users,
    emails.map((email) => ({
      email,
      name: 'Large Event Buyer',
      role: 'customer',
      createdAt: new Date(SALE_START),
    })),
  );

  const created = await tx
    .select({ id: users.id })
    .from(users)
    .where(eq(users.name, 'Large Event Buyer'))
    .orderBy(asc(users.id));
  return created.map(({ id }) => id);
}

/**
 * Sends all rows as one JSON value. A normal insert sends every single value on its own, which
 * takes much longer for this many rows.
 */
async function insertMany<T extends PgTable>(tx: Transaction, table: T, rows: T['$inferInsert'][]) {
  const columns = Object.entries(getTableColumns(table)).filter(([key]) => key in (rows[0] ?? {}));
  if (columns.length === 0) return;

  const names = sql.join(
    columns.map(([, column]) => sql.identifier(column.name)),
    sql`, `,
  );
  const json = JSON.stringify(
    rows.map((row) =>
      Object.fromEntries(columns.map(([key, { name }]) => [name, row[key as keyof typeof row]])),
    ),
  );

  await tx.execute(
    sql`insert into ${table} (${names}) select ${names} from json_populate_recordset(null::${table}, ${json})`,
  );
}

async function readSeatsBySection(tx: Transaction, eventId: number): Promise<SeatToPrice[][]> {
  const found = await tx
    .select({
      id: seats.id,
      sectionId: sections.id,
      rowPosition: seatRows.position,
      number: seats.number,
      pricePoisha: sections.pricePoisha,
    })
    .from(seats)
    .innerJoin(seatRows, eq(seatRows.id, seats.rowId))
    .innerJoin(sections, eq(sections.id, seatRows.sectionId))
    .where(eq(sections.eventId, eventId))
    .orderBy(asc(seatRows.position), asc(seats.number));

  return [...Map.groupBy(found, ({ sectionId }) => sectionId).values()];
}

/** Gives out the seats of each section from the front to the back, every seat once. */
function createSeatPicker(seatsBySection: SeatToPrice[][]) {
  const nextSeat = seatsBySection.map(() => 0);

  return (section: number, count: number): SeatToPrice[] => {
    const start = nextSeat[section]!;
    nextSeat[section] = start + count;
    return seatsBySection[section]!.slice(start, start + count);
  };
}
