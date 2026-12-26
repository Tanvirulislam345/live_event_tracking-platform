/** What the API sends. Times arrive as ISO text and money as whole poisha (1 BDT = 100 poisha). */

export interface Profile {
  id: number;
  email: string;
  name: string;
  role: 'customer' | 'organizer';
}

export interface EventSummary {
  slug: string;
  name: string;
  startsAt: string;
  timeZone: string;
}

export type SeatState = 'free' | 'held' | 'sold';

export interface Seat {
  label: string;
  number: number;
  state: SeatState;
}

export interface Section {
  name: string;
  pricePoisha: number;
  rows: { label: string; seats: Seat[] }[];
}

export interface SeatMap {
  event: EventSummary & { maxSeatsPerBooking: number };
  version: number;
  sections: Section[];
}

/** The WebSocket message after every seat change. */
export interface SeatChange {
  eventSlug: string;
  version: number;
  seats: { label: string; state: SeatState }[];
}

export interface Violation {
  rule: string;
  seats: string[];
  message: string;
}

/** Fixed by the server when the seats are held. */
export interface Price {
  grossPoisha: number;
  seatDiscountPoisha: number;
  seatPromotionNames: string[];
  subtotalPoisha: number;
  bookingDiscountPoisha: number;
  bookingPromotionName: string | null;
  serviceFeePoisha: number;
  vatPoisha: number;
  payablePoisha: number;
}

export type BookingStatus =
  'HELD' | 'EXPIRED' | 'RELEASED' | 'PAID' | 'PARTIALLY_CANCELLED' | 'CANCELLED';

export type PaymentStatus = 'PENDING' | 'FAILED' | 'SUCCEEDED' | 'AMOUNT_MISMATCH' | 'REFUND_DUE';

/** One line in the list of bookings. */
export interface BookingSummary {
  id: string;
  status: BookingStatus;
  event: EventSummary;
  payablePoisha: number;
  seats: string[];
}

export interface BookedSeat {
  label: string;
  section: string;
  netPoisha: number;
  /** Null until the worker has created the ticket. */
  ticketId: string | null;
  /** Set when the customer has cancelled this seat. */
  refund: { amountPoisha: number } | null;
}

export interface BookingDetails {
  id: string;
  status: BookingStatus;
  event: EventSummary;
  createdAt: string;
  expiresAt: string;
  paidAt: string | null;
  serverTime: string;
  couponEntered: string | null;
  price: Price;
  seats: BookedSeat[];
  /** Every try to pay, the first one first. `problem` says why money must be checked. */
  payments: { status: PaymentStatus; problem: string | null }[];
}

export interface RefundSummary {
  refundBps: number;
  refundPoisha: number;
  seats: { label: string }[];
}
