import {
  Inject,
  Injectable,
  Logger,
  type BeforeApplicationShutdown,
  type OnApplicationBootstrap,
} from '@nestjs/common';
import type { Worker } from 'bullmq';
import { ENV } from '../../config/config.module.js';
import type { Env } from '../../config/env.js';
import { createWorker } from '../../queues/queues.js';
import { TICKET_QUEUE, type TicketJob } from './ticket.queue.js';
import { TicketsService } from './tickets.service.js';

const RECOVERY_INTERVAL_MS = 30_000;

/** Creates tickets for queued jobs and regularly looks for bookings whose job was lost (C3). */
@Injectable()
export class TicketWorker implements OnApplicationBootstrap, BeforeApplicationShutdown {
  private readonly logger = new Logger(TicketWorker.name);
  private worker?: Worker<TicketJob>;
  private recoveryTimer?: NodeJS.Timeout;

  constructor(
    @Inject(ENV) private readonly env: Env,
    private readonly tickets: TicketsService,
  ) {}

  async onApplicationBootstrap() {
    this.worker = createWorker<TicketJob>(TICKET_QUEUE, this.env, ({ data }) =>
      this.tickets.createMissing(data.bookingId),
    );
    this.recoveryTimer = setInterval(() => void this.recover(), RECOVERY_INTERVAL_MS);
    await this.recover();
  }

  private async recover(): Promise<void> {
    try {
      const count = await this.tickets.createMissing();
      if (count > 0) this.logger.warn(`Recovered ${count} missing tickets`);
    } catch (error) {
      // The next scan tries again.
      this.logger.error(`Recovery scan failed: ${String(error)}`);
    }
  }

  /** Finishes the running jobs while the database is still open. */
  async beforeApplicationShutdown() {
    clearInterval(this.recoveryTimer);
    await this.worker?.close();
  }
}
