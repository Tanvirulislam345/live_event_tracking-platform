export interface SeatOwner {
  bookingId: string;
  status: string;
  expiresAt: Date;
}

interface OwnedSeat {
  /** The booking that owns the seat, even if its hold has already expired. */
  owner: SeatOwner | null;
}

/** A hold ends exactly at `expiresAt`, whether or not anything has cleaned it up. */
function hasExpired({ owner }: OwnedSeat, at: Date): boolean {
  return owner?.status === 'HELD' && owner.expiresAt <= at;
}

export function isTaken(seat: OwnedSeat, at: Date): boolean {
  return seat.owner !== null && !hasExpired(seat, at);
}

export function findExpiredHolds(seats: OwnedSeat[], at: Date): string[] {
  const bookingIds = seats
    .filter((seat) => hasExpired(seat, at))
    .flatMap(({ owner }) => owner?.bookingId ?? []);

  return [...new Set(bookingIds)];
}
