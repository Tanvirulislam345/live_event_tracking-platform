import { z } from 'zod';

const MAX_DAYS = 366;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** Both days are included. A day begins at midnight in the time zone of the event. */
const dateRange = z.object({ from: z.iso.date(), to: z.iso.date() });

function isUsableRange({ from, to }: DateRange): boolean {
  const days = (Date.parse(to) - Date.parse(from)) / MS_PER_DAY + 1;
  return days >= 1 && days <= MAX_DAYS;
}

const RANGE_ERROR = {
  message: `"from" must not be after "to" and the range can have at most ${MAX_DAYS} days`,
  path: ['from'],
};

/** Written as "time_id", for example 2026-12-30T17:45:00.000Z_5f0c... */
const cursor = z
  .string()
  .transform((value) => value.split('_'))
  .pipe(z.tuple([z.iso.datetime(), z.uuid()]))
  .transform(([paidAt, id]) => ({ paidAt: new Date(paidAt), id }));

export const dateRangeSchema = dateRange.refine(isUsableRange, RANGE_ERROR);

export const bookingListSchema = dateRange
  .extend({
    email: z.string().trim().toLowerCase().max(200).optional(),
    status: z.enum(['PAID', 'PARTIALLY_CANCELLED', 'CANCELLED']).optional(),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    cursor: cursor.optional(),
  })
  .refine(isUsableRange, RANGE_ERROR);

export type DateRange = z.infer<typeof dateRange>;
export type BookingListInput = z.infer<typeof bookingListSchema>;
export type BookingCursor = z.infer<typeof cursor>;

export function formatCursor({ paidAt, id }: BookingCursor): string {
  return `${paidAt.toISOString()}_${id}`;
}
