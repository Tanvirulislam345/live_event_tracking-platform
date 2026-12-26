import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Clock } from '../../clock/clock.js';
import type { Database } from '../../database/database.js';
import { DATABASE } from '../../database/database.module.js';
import type { SessionUser } from '../auth/session-user.js';
import { formatSeatLabel } from '../holds/seat-label.js';
import { findVisibleEvent, readSeatsOfEvent, readVisibleEvents } from './seat-map.repository.js';
import { getSeatState, type SeatState } from './seat-state.js';

export interface EventSummary {
  slug: string;
  name: string;
  startsAt: Date;
  timeZone: string;
}

export interface SeatMap {
  event: EventSummary & { maxSeatsPerBooking: number };
  version: number;
  sections: {
    name: string;
    pricePoisha: number;
    rows: { label: string; seats: { label: string; number: number; state: SeatState }[] }[];
  }[];
}

@Injectable()
export class SeatMapService {
  constructor(
    @Inject(DATABASE) private readonly database: Database,
    private readonly clock: Clock,
  ) {}

  listEvents(user: SessionUser): Promise<EventSummary[]> {
    return readVisibleEvents(this.database, user);
  }

  /** Refuses an event that this user may not see. */
  async checkAccess(user: SessionUser, slug: string): Promise<void> {
    const event = await findVisibleEvent(this.database, user, slug);
    if (!event) throw new NotFoundException('Event not found');
  }

  /** Reads the version and the seats at the same moment, so they always belong together. */
  async getSeatMap(user: SessionUser, slug: string): Promise<SeatMap> {
    return this.database.transaction(
      async (tx) => {
        const found = await findVisibleEvent(tx, user, slug);
        if (!found) throw new NotFoundException('Event not found');

        const { id, version, ...event } = found;
        const seats = await readSeatsOfEvent(tx, id);
        return { event, version, sections: groupSeats(seats, this.clock.now()) };
      },
      { isolationLevel: 'repeatable read', accessMode: 'read only' },
    );
  }
}

type SeatRecord = Awaited<ReturnType<typeof readSeatsOfEvent>>[number];

/** Turns the flat list into sections with rows with seats. The order stays the same. */
function groupSeats(seats: SeatRecord[], at: Date): SeatMap['sections'] {
  const seatsBySection = Map.groupBy(seats, (seat) => seat.sectionId);

  return [...seatsBySection.values()].map((sectionSeats) => {
    const { section, pricePoisha } = sectionSeats[0]!;
    const seatsByRow = Map.groupBy(sectionSeats, (seat) => seat.row);

    return {
      name: section,
      pricePoisha,
      rows: [...seatsByRow].map(([row, rowSeats]) => ({
        label: row,
        seats: rowSeats.map(({ number, owner }) => ({
          label: formatSeatLabel(row, number),
          number,
          state: getSeatState(owner, at),
        })),
      })),
    };
  });
}
