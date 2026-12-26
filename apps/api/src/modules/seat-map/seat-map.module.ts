import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { SeatMapController } from './seat-map.controller.js';
import { SeatMapGateway } from './seat-map.gateway.js';
import { SeatMapPublisher } from './seat-map.publisher.js';
import { SeatMapService } from './seat-map.service.js';

@Module({
  imports: [AuthModule],
  controllers: [SeatMapController],
  providers: [SeatMapService, SeatMapGateway, SeatMapPublisher],
  exports: [SeatMapPublisher],
})
export class SeatMapModule {}
