import type { z } from 'zod';
import { seatSelectionSchema } from '../holds/hold.schema.js';

export const cancellationSchema = seatSelectionSchema.pick({ seats: true });

export type CancellationInput = z.infer<typeof cancellationSchema>;
