import { Controller, Get, Param, Query } from '@nestjs/common';
import { CurrentUser, OnlyRole } from '../auth/access.decorators.js';
import type { SessionUser } from '../auth/session-user.js';
import {
  bookingListSchema,
  dateRangeSchema,
  type BookingListInput,
  type DateRange,
} from './report.schema.js';
import {
  ReportsService,
  type BookingsReport,
  type DaysReport,
  type PaymentProblems,
  type SectionsReport,
} from './reports.service.js';

@Controller('events/:slug/reports')
@OnlyRole('organizer')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get('days')
  getDays(
    @CurrentUser() user: SessionUser,
    @Param('slug') slug: string,
    @Query({ schema: dateRangeSchema }) range: DateRange,
  ): Promise<DaysReport> {
    return this.reports.getDays(user, slug, range);
  }

  @Get('sections')
  getSections(
    @CurrentUser() user: SessionUser,
    @Param('slug') slug: string,
    @Query({ schema: dateRangeSchema }) range: DateRange,
  ): Promise<SectionsReport> {
    return this.reports.getSections(user, slug, range);
  }

  @Get('bookings')
  getBookings(
    @CurrentUser() user: SessionUser,
    @Param('slug') slug: string,
    @Query({ schema: bookingListSchema }) input: BookingListInput,
  ): Promise<BookingsReport> {
    return this.reports.getBookings(user, slug, input);
  }

  @Get('payment-problems')
  getPaymentProblems(
    @CurrentUser() user: SessionUser,
    @Param('slug') slug: string,
  ): Promise<PaymentProblems> {
    return this.reports.getPaymentProblems(user, slug);
  }
}
