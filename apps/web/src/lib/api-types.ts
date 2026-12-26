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

export interface Price {
  payablePoisha: number;
}

export interface Hold {
  id: string;
  expiresAt: string;
  price: Price;
  seats: { label: string }[];
}
