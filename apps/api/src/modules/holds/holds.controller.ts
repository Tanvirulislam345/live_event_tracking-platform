import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Headers,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { CurrentUser, OnlyRole } from '../auth/access.decorators.js';
import type { SessionUser } from '../auth/session-user.js';
import type { PricedBooking } from '../pricing/price-booking.js';
import {
  createHoldSchema,
  seatSelectionSchema,
  type CreateHoldInput,
  type SeatSelectionInput,
} from './hold.schema.js';
import { HoldRateLimiter } from './hold-rate-limiter.js';
import type { Hold } from './holds.repository.js';
import { HoldsService } from './holds.service.js';

const MAX_KEY_LENGTH = 100;

@Controller()
@OnlyRole('customer')
export class HoldsController {
  constructor(
    private readonly holds: HoldsService,
    private readonly rateLimiter: HoldRateLimiter,
  ) {}

  @Post('holds')
  async create(
    @CurrentUser() user: SessionUser,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Body({ schema: createHoldSchema }) input: CreateHoldInput,
  ): Promise<Hold> {
    if (!idempotencyKey || idempotencyKey.length > MAX_KEY_LENGTH) {
      throw new BadRequestException(
        `Send an Idempotency-Key header with 1 to ${MAX_KEY_LENGTH} characters`,
      );
    }

    await this.rateLimiter.check(user.id);
    return this.holds.create(user.id, idempotencyKey, input);
  }

  @Delete('holds/:id')
  @HttpCode(204)
  release(@CurrentUser() user: SessionUser, @Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.holds.release(user.id, id);
  }

  @Post('events/:slug/quote')
  @HttpCode(200)
  quote(
    @Param('slug') slug: string,
    @Body({ schema: seatSelectionSchema }) input: SeatSelectionInput,
  ): Promise<PricedBooking> {
    return this.holds.quote(slug, input);
  }
}
