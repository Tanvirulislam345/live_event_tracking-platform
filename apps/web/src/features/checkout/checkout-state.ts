import type { BookingDetails, PaymentStatus } from '@/lib/api-types';

/** Everything the checkout can show. In the first three, the customer can still pay. */
export type CheckoutState =
  | 'ready'
  | 'waiting'
  | 'failed'
  | 'expired'
  | 'expiredWaiting'
  | 'released'
  | 'refundDue'
  | 'amountMismatch'
  | 'confirmed'
  | 'confirmedLate'
  | 'cancelled';

/** Turns the booking and its payments into one state. The order matters: money comes first. */
export function getCheckoutState(booking: BookingDetails): CheckoutState {
  const { status, paidAt, expiresAt, payments } = booking;
  const hasPayment = (wanted: PaymentStatus) =>
    payments.some((payment) => payment.status === wanted);

  if (status === 'CANCELLED') return 'cancelled';
  if (paidAt) return Date.parse(paidAt) >= Date.parse(expiresAt) ? 'confirmedLate' : 'confirmed';
  if (hasPayment('REFUND_DUE')) return 'refundDue';
  if (hasPayment('AMOUNT_MISMATCH')) return 'amountMismatch';
  if (status === 'RELEASED') return 'released';
  if (status === 'EXPIRED') return hasPayment('PENDING') ? 'expiredWaiting' : 'expired';
  if (hasPayment('PENDING')) return 'waiting';
  return hasPayment('FAILED') ? 'failed' : 'ready';
}
