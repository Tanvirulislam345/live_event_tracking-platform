import { Module } from '@nestjs/common';
import { HoldRateLimiter } from './hold-rate-limiter.js';
import { HoldsController } from './holds.controller.js';
import { HoldsService } from './holds.service.js';

@Module({
  controllers: [HoldsController],
  providers: [HoldsService, HoldRateLimiter],
})
export class HoldsModule {}
