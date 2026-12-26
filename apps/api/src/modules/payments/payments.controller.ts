import {
  Body,
  Controller,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
  type RawBodyRequest,
} from '@nestjs/common';
import type { Request } from 'express';
import { CurrentUser, OnlyRole, Public } from '../auth/access.decorators.js';
import type { SessionUser } from '../auth/session-user.js';
import { PaymentsService, type StartedPayment } from './payments.service.js';
import { WebhookSignatureGuard } from './webhook-signature.guard.js';
import { webhookSchema, type WebhookInput } from './webhook.schema.js';
import { WebhookService, type WebhookResult } from './webhook.service.js';

@Controller()
export class PaymentsController {
  constructor(
    private readonly payments: PaymentsService,
    private readonly webhooks: WebhookService,
  ) {}

  @Post('holds/:id/payments')
  @OnlyRole('customer')
  start(
    @CurrentUser() user: SessionUser,
    @Param('id', ParseUUIDPipe) bookingId: string,
  ): Promise<StartedPayment> {
    return this.payments.start(user.id, bookingId);
  }

  /** Public means "no sign-in". The guard checks the signature of the gateway instead. */
  @Public()
  @UseGuards(WebhookSignatureGuard)
  @Post('webhooks/payment')
  @HttpCode(200)
  receive(
    @Req() request: RawBodyRequest<Request>,
    @Body({ schema: webhookSchema }) event: WebhookInput,
  ): Promise<WebhookResult> {
    return this.webhooks.receive(event, request.rawBody?.toString() ?? '');
  }
}
