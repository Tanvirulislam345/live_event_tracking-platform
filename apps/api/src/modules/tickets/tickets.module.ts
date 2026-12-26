import { Module } from '@nestjs/common';
import { TicketQueue } from './ticket.queue.js';

/** The API only asks for tickets. The worker creates them, see worker.module.ts. */
@Module({
  providers: [TicketQueue],
  exports: [TicketQueue],
})
export class TicketsModule {}
