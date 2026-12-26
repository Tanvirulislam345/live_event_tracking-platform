import { Controller, Get, Param } from '@nestjs/common';
import { CurrentUser } from '../auth/access.decorators.js';
import type { SessionUser } from '../auth/session-user.js';
import { SeatMapService, type EventSummary, type SeatMap } from './seat-map.service.js';

@Controller('events')
export class SeatMapController {
  constructor(private readonly seatMaps: SeatMapService) {}

  @Get()
  list(@CurrentUser() user: SessionUser): Promise<EventSummary[]> {
    return this.seatMaps.listEvents(user);
  }

  @Get(':slug/seat-map')
  get(@CurrentUser() user: SessionUser, @Param('slug') slug: string): Promise<SeatMap> {
    return this.seatMaps.getSeatMap(user, slug);
  }
}
