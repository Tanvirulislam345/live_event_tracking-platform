import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { Database } from '../../database/database.js';
import { DATABASE } from '../../database/database.module.js';
import type { SessionUser } from '../auth/session-user.js';
import { readSeatsOfBookings } from '../bookings/bookings.repository.js';
import { findVisibleEvent } from '../seat-map/seat-map.repository.js';
import { formatCursor, type BookingListInput, type DateRange } from './report.schema.js';
import {
  readPaidBookings,
  readPaymentProblems,
  readRefundsByDay,
  readSalesByDay,
  readSectionSizes,
  readSoldSeatsBySection,
  type ReportScope,
} from './reports.repository.js';

const MAX_PROBLEMS = 100;

/** The numbers of the organizer dashboard. Each report runs a fixed number of queries. */
@Injectable()
export class ReportsService {
  constructor(@Inject(DATABASE) private readonly database: Database) {}

  /** Revenue, bookings and refunds for every day of the range, also for days without sales. */
  async getDays(user: SessionUser, slug: string, range: DateRange) {
    const scope = await this.getScope(user, slug, range);
    const [sales, refunds] = await Promise.all([
      readSalesByDay(this.database, scope),
      readRefundsByDay(this.database, scope),
    ]);

    const salesByDay = new Map(sales.map((day) => [day.date, day]));
    const refundsByDay = new Map(refunds.map((day) => [day.date, day.refundPoisha]));
    const days = listDays(range).map((date) => ({
      date,
      bookings: salesByDay.get(date)?.bookings ?? 0,
      revenuePoisha: salesByDay.get(date)?.revenuePoisha ?? 0,
      refundPoisha: refundsByDay.get(date) ?? 0,
    }));

    return {
      timeZone: scope.timeZone,
      total: {
        bookings: sum(days.map((day) => day.bookings)),
        revenuePoisha: sum(days.map((day) => day.revenuePoisha)),
        refundPoisha: sum(days.map((day) => day.refundPoisha)),
      },
      days,
    };
  }

  async getSections(user: SessionUser, slug: string, range: DateRange) {
    const scope = await this.getScope(user, slug, range);
    const [sizes, sold] = await Promise.all([
      readSectionSizes(this.database, scope.eventId),
      readSoldSeatsBySection(this.database, scope),
    ]);
    const soldBySection = new Map(sold.map((section) => [section.sectionId, section.soldSeats]));

    return sizes.map(({ id, name, totalSeats }) => {
      const soldSeats = soldBySection.get(id) ?? 0;
      return {
        name,
        totalSeats,
        soldSeats,
        // In basis points like every percentage here, so 1042 means 10.42%.
        occupancyBps: Math.round((soldSeats * 10_000) / totalSeats),
      };
    });
  }

  /** One page of paid bookings. `nextCursor` asks for the next page and is null on the last one. */
  async getBookings(user: SessionUser, slug: string, input: BookingListInput) {
    const scope = await this.getScope(user, slug, input);
    // One more than needed shows if there is another page.
    const found = await readPaidBookings(this.database, scope, {
      ...input,
      limit: input.limit + 1,
    });
    const page = found.slice(0, input.limit);
    const last = page.at(-1);

    // One query for the seats of the whole page, not one for each booking.
    const seats = await readSeatsOfBookings(
      this.database,
      page.map(({ id }) => id),
    );
    const seatsByBooking = Map.groupBy(seats, ({ bookingId }) => bookingId);

    return {
      bookings: page.map((booking) => {
        const ownSeats = seatsByBooking.get(booking.id) ?? [];
        return {
          ...booking,
          seats: ownSeats.map(({ label }) => label),
          refundPoisha: sum(ownSeats.map(({ refund }) => refund?.amountPoisha ?? 0)),
        };
      }),
      nextCursor: last && found.length > page.length ? formatCursor(last) : null,
    };
  }

  /** Has no date range, because somebody must look at a problem however old it is. */
  async getPaymentProblems(user: SessionUser, slug: string) {
    const event = await this.getEvent(user, slug);
    return readPaymentProblems(this.database, event.id, MAX_PROBLEMS);
  }

  private async getScope(user: SessionUser, slug: string, range: DateRange): Promise<ReportScope> {
    const event = await this.getEvent(user, slug);
    return { eventId: event.id, timeZone: event.timeZone, from: range.from, to: range.to };
  }

  /** The event of another organizer looks like it does not exist. */
  private async getEvent(user: SessionUser, slug: string) {
    const event = await findVisibleEvent(this.database, user, slug);
    if (!event) throw new NotFoundException('Event not found');
    return event;
  }
}

export type DaysReport = Awaited<ReturnType<ReportsService['getDays']>>;
export type SectionsReport = Awaited<ReturnType<ReportsService['getSections']>>;
export type BookingsReport = Awaited<ReturnType<ReportsService['getBookings']>>;
export type PaymentProblems = Awaited<ReturnType<ReportsService['getPaymentProblems']>>;

/** ["2026-12-31", "2027-01-01"]. These are calendar days without a time, so UTC is safe here. */
function listDays({ from, to }: DateRange): string[] {
  const days: string[] = [];
  const day = new Date(from);

  while (day <= new Date(to)) {
    days.push(day.toISOString().slice(0, 10));
    day.setUTCDate(day.getUTCDate() + 1);
  }
  return days;
}

function sum(values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}
