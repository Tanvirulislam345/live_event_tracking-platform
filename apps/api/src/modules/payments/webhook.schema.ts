import { z } from 'zod';

export const webhookSchema = z.object({
  event_id: z.string().min(1),
  // Any text is allowed, so an event type that we do not use is kept too.
  type: z.string().min(1),
  payment_ref: z.string().min(1),
  /** Whole BDT. */
  amount: z.int(),
});

export type WebhookInput = z.infer<typeof webhookSchema>;
