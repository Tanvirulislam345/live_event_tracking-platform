import { percentOf } from '../../common/rounding.js';

const MS_PER_HOUR = 60 * 60 * 1000;

export interface RefundTier {
  minHoursBefore: number;
  refundBps: number;
}

export interface Cancellation {
  eventStartsAt: Date;
  cancelledAt: Date;
  tiers: RefundTier[];
}

/** Finds the refund percentage. Exactly 72 hours before still counts as "72 hours or more". */
export function findRefundBps({ eventStartsAt, cancelledAt, tiers }: Cancellation): number {
  const msBefore = eventStartsAt.getTime() - cancelledAt.getTime();
  const [bestTier] = tiers
    .filter((tier) => msBefore >= tier.minHoursBefore * MS_PER_HOUR)
    .sort((a, b) => b.minHoursBefore - a.minHoursBefore);

  return bestTier?.refundBps ?? 0;
}

/** Refund for one seat. The service fee and the VAT are never part of the net price. */
export function calculateSeatRefund(netPoisha: number, cancellation: Cancellation): number {
  return percentOf(netPoisha, findRefundBps(cancellation));
}
