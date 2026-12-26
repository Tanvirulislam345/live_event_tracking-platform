import { Module } from '@nestjs/common';
import { SeatMapModule } from '../seat-map/seat-map.module.js';
import { CancellationsController } from './cancellations.controller.js';
import { CancellationsService } from './cancellations.service.js';

@Module({
  imports: [SeatMapModule],
  controllers: [CancellationsController],
  providers: [CancellationsService],
})
export class CancellationsModule {}
