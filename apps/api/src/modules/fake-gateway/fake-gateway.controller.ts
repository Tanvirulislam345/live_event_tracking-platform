import { Body, Controller, Get, Header, HttpCode, Inject, Param, Post } from '@nestjs/common';
import { ENV } from '../../config/config.module.js';
import type { Env } from '../../config/env.js';
import { Public } from '../auth/access.decorators.js';
import { FakeGatewayService } from './fake-gateway.service.js';
import { payFormSchema, type PayForm } from './pay-actions.js';
import { renderPayPage, renderSentPage } from './pay-page.js';

const HTML = 'text/html; charset=utf-8';

/** Public like the page of a real provider. The random payment reference is the key to it. */
@Public()
@Controller('fake-gateway/:reference')
export class FakeGatewayController {
  constructor(
    private readonly gateway: FakeGatewayService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  @Get()
  @Header('Content-Type', HTML)
  async showPage(@Param('reference') reference: string): Promise<string> {
    return renderPayPage(await this.gateway.getPayment(reference), this.env.LATE_WEBHOOK_SECONDS);
  }

  @Post()
  @HttpCode(200)
  @Header('Content-Type', HTML)
  async pay(
    @Param('reference') reference: string,
    @Body({ schema: payFormSchema }) { action }: PayForm,
  ): Promise<string> {
    await this.gateway.pay(reference, action);
    return renderSentPage(this.env.WEB_ORIGIN);
  }
}
