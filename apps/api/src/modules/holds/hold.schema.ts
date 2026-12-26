import { z } from 'zod';

const seatLabel = z.string().regex(/^.+-[1-9]\d{0,5}$/, 'Write a seat as row and number, like C-7');

export const seatSelectionSchema = z.object({
  // 100 only stops huge requests. The real limit of the event is checked by the seat rules.
  seats: z
    .array(seatLabel)
    .min(1)
    .max(100)
    .transform((seats) => [...new Set(seats)]),
  coupon: z
    .string()
    .trim()
    .max(50)
    .nullish()
    .transform((coupon) => coupon || null),
});

export const createHoldSchema = seatSelectionSchema.extend({ eventSlug: z.string().min(1) });

export type SeatSelectionInput = z.infer<typeof seatSelectionSchema>;
export type CreateHoldInput = z.infer<typeof createHoldSchema>;
