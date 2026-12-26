import { Inject, Injectable, Logger, type OnApplicationShutdown } from '@nestjs/common';
import type { Queue } from 'bullmq';
import { ENV } from '../../config/config.module.js';
import type { Env } from '../../config/env.js';
import { createQueue } from '../../queues/queues.js';

export const TICKET_QUEUE = 'tickets';

export interface TicketJob {
  bookingId: string;
}

/** Lets the API ask the worker for the tickets of a booking. */
@Injectable()
export class TicketQueue implements OnApplicationShutdown {
  readonly queue: Queue<TicketJob>;
  private readonly logger = new Logger(TicketQueue.name);

  constructor(@Inject(ENV) env: Env) {
    this.queue = createQueue(TICKET_QUEUE, env);
  }

  /**
   * Does not wait for Redis, because the payment is already saved and the gateway needs its answer.
   * If the job is lost, the recovery scan of the worker creates the tickets.
   */
  request(bookingId: string): void {
    this.queue
      .add('create-tickets', { bookingId }, { attempts: 5, backoff: 1_000 })
      .catch((error) => this.logger.error(`Ticket job was not queued: ${String(error)}`));
  }

  async onApplicationShutdown() {
    await this.queue.close();
  }
}
