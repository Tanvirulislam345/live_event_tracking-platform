import { Body, Controller, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { CurrentUser, OnlyRole } from '../auth/access.decorators.js';
import type { SessionUser } from '../auth/session-user.js';
import { cancellationSchema, type CancellationInput } from './cancellation.schema.js';
import {
  CancellationsService,
  type CancelledBooking,
  type RefundSummary,
} from './cancellations.service.js';

@Controller('bookings/:id')
@OnlyRole('customer')
export class CancellationsController {
  constructor(private readonly cancellations: CancellationsService) {}

  @Post('refund-preview')
  @HttpCode(200)
  preview(
    @CurrentUser() user: SessionUser,
    @Param('id', ParseUUIDPipe) bookingId: string,
    @Body({ schema: cancellationSchema }) { seats }: CancellationInput,
  ): Promise<RefundSummary> {
    return this.cancellations.preview({ customerId: user.id, bookingId, labels: seats });
  }

  @Post('cancellations')
  cancel(
    @CurrentUser() user: SessionUser,
    @Param('id', ParseUUIDPipe) bookingId: string,
    @Body({ schema: cancellationSchema }) { seats }: CancellationInput,
  ): Promise<CancelledBooking> {
    return this.cancellations.cancel({ customerId: user.id, bookingId, labels: seats });
  }
}
