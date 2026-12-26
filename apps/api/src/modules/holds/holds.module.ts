import { Module } from '@nestjs/common';
import { SeatMapModule } from '../seat-map/seat-map.module.js';
import { HoldRateLimiter } from './hold-rate-limiter.js';
import { HoldsController } from './holds.controller.js';
import { HoldsService } from './holds.service.js';

@Module({
  imports: [SeatMapModule],
  controllers: [HoldsController],
  providers: [HoldsService, HoldRateLimiter],
})
export class HoldsModule {}
