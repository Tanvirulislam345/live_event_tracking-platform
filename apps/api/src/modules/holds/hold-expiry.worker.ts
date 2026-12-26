import {
  Inject,
  Injectable,
  Logger,
  type BeforeApplicationShutdown,
  type OnApplicationBootstrap,
} from '@nestjs/common';
import { and, asc, eq, lte } from 'drizzle-orm';
import { Clock } from '../../clock/clock.js';
import { repeat } from '../../common/repeat.js';
import type { Database } from '../../database/database.js';
import { DATABASE } from '../../database/database.module.js';
import { bookings } from '../../database/schema/index.js';
import { recordSeatChange } from '../seat-map/record-seat-change.js';
import { SeatMapPublisher } from '../seat-map/seat-map.publisher.js';
import { endHolds, lockRowsOfBooking } from './holds.repository.js';

const PAUSE_MS = 1_000;
const MAX_HOLDS_PER_RUN = 100;

/**
 * Ends holds whose time is over, so the open maps show their seats as free.
 * Selling does not depend on it: a new hold ends expired ones by itself (TC-14).
 */
@Injectable()
export class HoldExpiryWorker implements OnApplicationBootstrap, BeforeApplicationShutdown {
  private readonly logger = new Logger(HoldExpiryWorker.name);
  private stop?: () => Promise<void>;

  constructor(
    @Inject(DATABASE) private readonly database: Database,
    private readonly clock: Clock,
    private readonly seatMap: SeatMapPublisher,
  ) {}

  onApplicationBootstrap() {
    this.stop = repeat(() => this.endExpiredHolds(), PAUSE_MS, this.logger);
  }

  private async endExpiredHolds(): Promise<void> {
    const expired = await this.database
      .select({ id: bookings.id, eventId: bookings.eventId })
      .from(bookings)
      .where(and(eq(bookings.status, 'HELD'), lte(bookings.expiresAt, this.clock.now())))
      .orderBy(asc(bookings.expiresAt))
      .limit(MAX_HOLDS_PER_RUN);

    for (const booking of expired) await this.endHold(booking);
  }

  private async endHold({ id, eventId }: { id: string; eventId: number }): Promise<void> {
    const change = await this.database.transaction(async (tx) => {
      await lockRowsOfBooking(tx, id);

      // It may have been paid or ended while this run waited for the lock. Then nothing changes.
      const at = this.clock.now();
      const endedIds = await endHolds(tx, [id], 'EXPIRED', at);
      return endedIds.length > 0 ? recordSeatChange(tx, eventId, endedIds, at) : null;
    });

    this.seatMap.publish(change);
  }

  async beforeApplicationShutdown() {
    await this.stop?.();
  }
}
