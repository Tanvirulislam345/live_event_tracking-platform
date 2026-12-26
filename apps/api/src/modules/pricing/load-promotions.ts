import { eq, sql } from 'drizzle-orm';
import type { Executor } from '../../database/database.js';
import { promotions, promotionSections } from '../../database/schema/index.js';
import type { Promotion } from './price-booking.js';

/** Reads the promotions of one event, each with the sections it applies to. */
export async function loadPromotions(executor: Executor, eventId: number): Promise<Promotion[]> {
  const found = await executor
    .select({
      promotion: promotions,
      sectionIds: sql<number[]>`array_remove(array_agg(${promotionSections.sectionId}), null)`,
    })
    .from(promotions)
    .leftJoin(promotionSections, eq(promotionSections.promotionId, promotions.id))
    .where(eq(promotions.eventId, eventId))
    .groupBy(promotions.id);

  return found.map(({ promotion, sectionIds }) => ({ ...promotion, sectionIds }));
}
