import { z } from 'zod';

/** The four buttons of Appendix C. */
export const PAY_ACTIONS = {
  succeed: { label: 'Succeed', type: 'payment.succeeded', deliveries: 1, isLate: false },
  fail: { label: 'Fail', type: 'payment.failed', deliveries: 1, isLate: false },
  succeedTwice: {
    label: 'Succeed but send the webhook twice',
    type: 'payment.succeeded',
    deliveries: 2,
    isLate: false,
  },
  succeedLate: {
    label: 'Succeed but send the webhook after',
    type: 'payment.succeeded',
    deliveries: 1,
    isLate: true,
  },
} as const;

export type PayAction = keyof typeof PAY_ACTIONS;

export const payFormSchema = z.object({
  action: z.enum(Object.keys(PAY_ACTIONS) as PayAction[]),
});

export type PayForm = z.infer<typeof payFormSchema>;
