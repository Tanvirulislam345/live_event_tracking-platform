import { Controller, Get, NotFoundException, Param, ParseUUIDPipe } from '@nestjs/common';
import { CurrentUser, OnlyRole } from '../auth/access.decorators.js';
import type { SessionUser } from '../auth/session-user.js';
import { BookingsService, type BookingDetails, type BookingSummary } from './bookings.service.js';

/** An address that cannot be a booking gets the same answer as an unknown one. */
const bookingIdPipe = new ParseUUIDPipe({
  exceptionFactory: () => new NotFoundException('Booking not found'),
});

@Controller('bookings')
@OnlyRole('customer')
export class BookingsController {
  constructor(private readonly bookings: BookingsService) {}

  @Get()
  list(@CurrentUser() user: SessionUser): Promise<BookingSummary[]> {
    return this.bookings.list(user.id);
  }

  @Get(':id')
  get(
    @CurrentUser() user: SessionUser,
    @Param('id', bookingIdPipe) id: string,
  ): Promise<BookingDetails> {
    return this.bookings.get(user.id, id);
  }
}
