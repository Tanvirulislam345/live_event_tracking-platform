import { eq } from 'drizzle-orm';
import { toBasisPoints, toPoisha } from '../../common/units.js';
import type { Database } from '../database.js';
import {
  events,
  promotions,
  promotionSections,
  refundTiers,
  seatRows,
  seats,
  sections,
  users,
} from '../schema/index.js';
import type { VenueFile } from './venue-file.js';

type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];

export type LoadVenueResult = 'created' | 'already-exists';

/**
 * Saves a venue in one transaction: everything or nothing.
 * An existing event is never changed, because customers may already have bookings for it.
 */
export async function loadVenue(database: Database, venue: VenueFile): Promise<LoadVenueResult> {
  return database.transaction(async (tx) => {
    const organizerId = await findOrCreateOrganizer(tx, venue.organizer);
    const eventId = await insertEvent(tx, venue, organizerId);

    if (eventId === undefined) return 'already-exists';

    const sectionIds = await insertSections(tx, venue, eventId);
    await insertSeats(tx, venue, eventId, sectionIds);
    await insertPromotions(tx, venue, eventId, sectionIds);
    await insertRefundTiers(tx, venue, eventId);

    return 'created';
  });
}

async function findOrCreateOrganizer(tx: Transaction, organizer: VenueFile['organizer']) {
  await tx
    .insert(users)
    .values({ ...organizer, role: 'organizer' })
    .onConflictDoNothing({ target: users.email });

  const [user] = await tx.select().from(users).where(eq(users.email, organizer.email));

  if (user?.role !== 'organizer') {
    throw new Error(`${organizer.email} already exists and is not an organizer`);
  }

  return user.id;
}

/** Returns undefined when an event with this slug already exists. */
async function insertEvent(tx: Transaction, venue: VenueFile, organizerId: number) {
  const [event] = await tx
    .insert(events)
    .values({
      slug: venue.slug,
      name: venue.name,
      organizerId,
      startsAt: venue.startsAt,
      timeZone: venue.timeZone,
      maxSeatsPerBooking: venue.limits.maxSeatsPerBooking,
      holdMinutes: venue.limits.holdMinutes,
      serviceFeeBps: toBasisPoints(venue.serviceFee.percent),
      serviceFeeMinPoisha: toPoisha(venue.serviceFee.minBdt),
      serviceFeeMaxPoisha: toPoisha(venue.serviceFee.maxBdt),
      vatBps: toBasisPoints(venue.vatPercent),
    })
    .onConflictDoNothing({ target: events.slug })
    .returning({ id: events.id });

  return event?.id;
}

/** Returns the new section ids by section name. */
async function insertSections(tx: Transaction, venue: VenueFile, eventId: number) {
  const inserted = await tx
    .insert(sections)
    .values(
      venue.sections.map((section, position) => ({
        eventId,
        name: section.name,
        pricePoisha: toPoisha(section.priceBdt),
        position,
      })),
    )
    .returning({ id: sections.id, name: sections.name });

  return new Map(inserted.map(({ id, name }) => [name, id]));
}

async function insertSeats(
  tx: Transaction,
  venue: VenueFile,
  eventId: number,
  sectionIds: Map<string, number>,
) {
  const rows = venue.sections.flatMap((section) =>
    section.rows.map((label) => ({ section, label })),
  );

  const insertedRows = await tx
    .insert(seatRows)
    .values(
      rows.map(({ section, label }, position) => ({
        eventId,
        sectionId: getSectionId(sectionIds, section.name),
        label,
        position,
      })),
    )
    .returning({ id: seatRows.id, label: seatRows.label });

  const seatsPerRow = new Map(rows.map(({ section, label }) => [label, section.seatsPerRow]));

  for (const row of insertedRows) {
    const numbers = Array.from({ length: seatsPerRow.get(row.label) ?? 0 }, (_, i) => i + 1);
    await tx.insert(seats).values(numbers.map((number) => ({ rowId: row.id, number })));
  }
}

async function insertPromotions(
  tx: Transaction,
  venue: VenueFile,
  eventId: number,
  sectionIds: Map<string, number>,
) {
  for (const [priority, promotion] of venue.promotions.entries()) {
    const shared = {
      eventId,
      priority,
      name: promotion.name,
      scope: promotion.scope,
      discountBps: toBasisPoints(promotion.percent),
      endsAt: promotion.endsAt,
    };

    if (promotion.scope === 'BOOKING') {
      await tx.insert(promotions).values({
        ...shared,
        couponCode: promotion.couponCode,
        minSeats: promotion.minSeats,
        minSubtotalPoisha: optionalPoisha(promotion.minSubtotalBdt),
        maxDiscountPoisha: optionalPoisha(promotion.maxDiscountBdt),
      });
      continue;
    }

    const [inserted] = await tx.insert(promotions).values(shared).returning({ id: promotions.id });

    await tx.insert(promotionSections).values(
      promotion.sections.map((name) => ({
        promotionId: inserted!.id,
        sectionId: getSectionId(sectionIds, name),
      })),
    );
  }
}

async function insertRefundTiers(tx: Transaction, venue: VenueFile, eventId: number) {
  if (venue.refundTiers.length === 0) return;

  await tx.insert(refundTiers).values(
    venue.refundTiers.map((tier) => ({
      eventId,
      minHoursBefore: tier.minHoursBefore,
      refundBps: toBasisPoints(tier.percent),
    })),
  );
}

function getSectionId(sectionIds: Map<string, number>, name: string): number {
  const id = sectionIds.get(name);
  if (id === undefined) throw new Error(`Unknown section: ${name}`);
  return id;
}

/** An empty condition stays empty. */
function optionalPoisha(bdt: number | undefined): number | undefined {
  return bdt === undefined ? undefined : toPoisha(bdt);
}
