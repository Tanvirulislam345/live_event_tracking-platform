import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { createHash } from 'node:crypto';
import { Clock } from '../../clock/clock.js';
import { hasViolatedConstraint, type Database, type Executor } from '../../database/database.js';
import { DATABASE } from '../../database/database.module.js';
import { bookings } from '../../database/schema/index.js';
import { loadPromotions } from '../pricing/load-promotions.js';
import { priceBooking, type PricedBooking } from '../pricing/price-booking.js';
import type { CreateHoldInput, SeatSelectionInput } from './hold.schema.js';
import {
  endHolds,
  findByIdempotencyKey,
  findEventBySlug,
  insertHold,
  lockRowsByLabel,
  lockRowsOfBooking,
  readHold,
  readSeatsOfRows,
  type Event,
  type Hold,
  type SeatWithOwner,
} from './holds.repository.js';
import { joinLabels, parseSeatLabel } from './seat-label.js';
import { findViolations, type Violation } from './seat-rules.js';

const MS_PER_MINUTE = 60_000;
const KEY_REUSED = 'This Idempotency-Key was already used for a different selection';

@Injectable()
export class HoldsService {
  constructor(
    @Inject(DATABASE) private readonly database: Database,
    private readonly clock: Clock,
  ) {}

  /** Holds every selected seat or none. Everything happens in one transaction. */
  async create(customerId: number, idempotencyKey: string, input: CreateHoldInput): Promise<Hold> {
    const event = await this.getEvent(input.eventSlug);
    const rowLabels = getRowLabels(input.seats);
    const requestFingerprint = createFingerprint(input);

    try {
      return await this.database.transaction(async (tx) => {
        await lockRowsByLabel(tx, event.id, rowLabels);

        const earlier = await findByIdempotencyKey(tx, customerId, idempotencyKey);
        if (earlier) {
          if (earlier.requestFingerprint !== requestFingerprint) throw keyReused();
          return readHold(tx, earlier.id);
        }

        // Read the clock after the lock, because waiting for it may have taken a while.
        const at = this.clock.now();
        const rowSeats = await readSeatsOfRows(tx, event.id, rowLabels);
        const selectedSeats = pickSelectedSeats(rowSeats, input.seats);
        rejectViolations(findAllViolations(event, rowSeats, selectedSeats, at));

        await endHolds(tx, findExpiredHolds(rowSeats, at), 'EXPIRED', at);

        const price = await this.calculatePrice(tx, event, selectedSeats, input.coupon, at);
        const bookingId = await insertHold(
          tx,
          {
            eventId: event.id,
            customerId,
            createdAt: at,
            expiresAt: new Date(at.getTime() + event.holdMinutes * MS_PER_MINUTE),
            idempotencyKey,
            requestFingerprint,
            couponEntered: input.coupon,
          },
          price,
        );

        return readHold(tx, bookingId);
      });
    } catch (error) {
      // Two requests used one key at the same moment for seats in different rows.
      if (hasViolatedConstraint(error, 'bookings_customer_key_unique')) throw keyReused();
      throw error;
    }
  }

  /** Gives the seats back before the hold ends. Calling it twice is harmless. */
  async release(customerId: number, bookingId: string): Promise<void> {
    await this.database.transaction(async (tx) => {
      await lockRowsOfBooking(tx, bookingId);

      const [booking] = await tx
        .select({ status: bookings.status, expiresAt: bookings.expiresAt })
        .from(bookings)
        .where(and(eq(bookings.id, bookingId), eq(bookings.customerId, customerId)));

      if (!booking) throw new NotFoundException('Hold not found');
      if (booking.status === 'EXPIRED' || booking.status === 'RELEASED') return;
      if (booking.status !== 'HELD') {
        throw new ConflictException('This booking is paid. Cancel it instead.');
      }

      const at = this.clock.now();
      await endHolds(tx, [bookingId], booking.expiresAt <= at ? 'EXPIRED' : 'RELEASED', at);
    });
  }

  /** Shows the price before holding. It locks nothing and saves nothing. */
  async quote(eventSlug: string, { seats, coupon }: SeatSelectionInput): Promise<PricedBooking> {
    const event = await this.getEvent(eventSlug);
    const rowSeats = await readSeatsOfRows(this.database, event.id, getRowLabels(seats));
    const selectedSeats = pickSelectedSeats(rowSeats, seats);

    return this.calculatePrice(this.database, event, selectedSeats, coupon, this.clock.now());
  }

  private async getEvent(slug: string): Promise<Event> {
    const event = await findEventBySlug(this.database, slug);
    if (!event) throw new NotFoundException('Event not found');
    return event;
  }

  private async calculatePrice(
    executor: Executor,
    event: Event,
    seats: SeatWithOwner[],
    coupon: string | null,
    at: Date,
  ): Promise<PricedBooking> {
    const promotions = await loadPromotions(executor, event.id);
    return priceBooking({ seats, promotions, coupon, at, fees: event });
  }
}

function getRowLabels(seatLabels: string[]): string[] {
  return [...new Set(seatLabels.map((label) => parseSeatLabel(label).row))];
}

function pickSelectedSeats(rowSeats: SeatWithOwner[], labels: string[]): SeatWithOwner[] {
  const seatsByLabel = new Map(rowSeats.map((seat) => [seat.label, seat]));
  const unknown = labels.filter((label) => !seatsByLabel.has(label));

  if (unknown.length > 0) {
    throw new BadRequestException(`This event has no seat ${joinLabels(unknown)}`);
  }

  return labels.flatMap((label) => seatsByLabel.get(label) ?? []);
}

/** A hold ends exactly at `expiresAt`, whether or not anything has cleaned it up. */
function hasExpired({ owner }: SeatWithOwner, at: Date): boolean {
  return owner?.status === 'HELD' && owner.expiresAt <= at;
}

function isTaken(seat: SeatWithOwner, at: Date): boolean {
  return seat.owner !== null && !hasExpired(seat, at);
}

function findExpiredHolds(rowSeats: SeatWithOwner[], at: Date): string[] {
  const bookingIds = rowSeats
    .filter((seat) => hasExpired(seat, at))
    .flatMap(({ owner }) => owner?.bookingId ?? []);

  return [...new Set(bookingIds)];
}

function findAllViolations(
  event: Event,
  rowSeats: SeatWithOwner[],
  selectedSeats: SeatWithOwner[],
  at: Date,
): Violation[] {
  const violations: Violation[] = [];
  const takenSeats = selectedSeats.filter((seat) => isTaken(seat, at)).map((seat) => seat.label);

  if (takenSeats.length > 0) {
    violations.push({
      rule: 'SEAT_TAKEN',
      seats: takenSeats,
      message: `Already taken: ${joinLabels(takenSeats)}.`,
    });
  }

  if (event.startsAt <= at) {
    violations.push({
      rule: 'EVENT_STARTED',
      seats: [],
      message: 'This event has already started.',
    });
  }

  const seatsByRow = Map.groupBy(rowSeats, (seat) => seat.rowId);
  const rows = [...seatsByRow.values()].map((row) =>
    row.map((seat) => ({ id: seat.id, label: seat.label, isTaken: isTaken(seat, at) })),
  );

  return violations.concat(
    findViolations({
      rows,
      selectedSeatIds: new Set(selectedSeats.map((seat) => seat.id)),
      maxSeats: event.maxSeatsPerBooking,
    }),
  );
}

/** 409 when somebody else has a seat, 422 when the selection itself breaks a rule. */
function rejectViolations(violations: Violation[]): void {
  if (violations.length === 0) return;

  const body = { message: violations.map(({ message }) => message).join(' '), violations };

  throw violations.some(({ rule }) => rule === 'SEAT_TAKEN')
    ? new ConflictException(body)
    : new UnprocessableEntityException(body);
}

function createFingerprint({ eventSlug, seats, coupon }: CreateHoldInput): string {
  const request = JSON.stringify([eventSlug, seats.toSorted(), coupon]);
  return createHash('sha256').update(request).digest('hex');
}

function keyReused() {
  return new UnprocessableEntityException(KEY_REUSED);
}
