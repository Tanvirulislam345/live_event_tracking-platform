import {
  Inject,
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
  type RawBodyRequest,
} from '@nestjs/common';
import type { Request } from 'express';
import { Clock } from '../../clock/clock.js';
import { ENV } from '../../config/config.module.js';
import type { Env } from '../../config/env.js';
import { isValidWebhook } from './webhook-signature.js';

/** Lets only the payment gateway through. It runs before the body is read or anything is saved. */
@Injectable()
export class WebhookSignatureGuard implements CanActivate {
  constructor(
    @Inject(ENV) private readonly env: Env,
    private readonly clock: Clock,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<RawBodyRequest<Request>>();
    const signedRequest = {
      timestamp: request.header('x-timestamp') ?? '',
      signature: request.header('x-signature') ?? '',
      rawBody: request.rawBody ?? '',
    };

    if (!isValidWebhook(this.env.PAYMENT_WEBHOOK_SECRET, signedRequest, this.clock.now())) {
      throw new UnauthorizedException('Wrong signature or old timestamp');
    }

    return true;
  }
}
