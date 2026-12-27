const bdtFormat = new Intl.NumberFormat('en-GB', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  trailingZeroDisplay: 'stripIfInteger',
  signDisplay: 'negative', // Shows a discount of zero as "0" and not as "-0".
});
const compactFormat = new Intl.NumberFormat('en-US', { notation: 'compact' });
const listFormat = new Intl.ListFormat('en-GB');

/** 34380 becomes "343.80" and 722000 becomes "7,220". */
export function formatAmount(poisha: number): string {
  return bdtFormat.format(poisha / 100);
}

/** For text without markup, such as a label for screen readers. Elsewhere use `Money`.
 *  34380 becomes "343.80 BDT" and 722000 becomes "7,220 BDT". */
export function formatBdt(poisha: number): string {
  return `${formatAmount(poisha)} BDT`;
}

/** For the axis of a chart: 2000000 becomes "20K". */
export function formatCompact(poisha: number): string {
  return compactFormat.format(poisha / 100);
}

/** 1042 becomes "10.42%". */
export function formatPercent(bps: number): string {
  return `${(bps / 100).toFixed(2)}%`;
}

/** Every date uses the time zone of the event, wherever the customer is. */
function formatDate(iso: string, timeZone: string, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat('en-GB', { timeZone, ...options }).format(new Date(iso));
}

/** "Friday 15 January 2027 at 19:00" */
export function formatDateTime(iso: string, timeZone: string): string {
  return formatDate(iso, timeZone, { dateStyle: 'full', timeStyle: 'short' });
}

/** "31 Dec 2026, 00:15" */
export function formatShortDateTime(iso: string, timeZone: string): string {
  return formatDate(iso, timeZone, { dateStyle: 'medium', timeStyle: 'short' });
}

/** "2026-12-31" becomes "31 Dec 2026". A calendar day has no time, so UTC keeps it the same. */
export function formatCalendarDay(day: string): string {
  return formatDate(day, 'UTC', { dateStyle: 'medium' });
}

/** "19:00" */
export function formatTime(iso: string, timeZone: string): string {
  return formatDate(iso, timeZone, { timeStyle: 'short' });
}

/** "15" */
export function formatDay(iso: string, timeZone: string): string {
  return formatDate(iso, timeZone, { day: 'numeric' });
}

/** "Jan 2027" */
export function formatMonth(iso: string, timeZone: string): string {
  return formatDate(iso, timeZone, { month: 'short', year: 'numeric' });
}

/** "Friday 15 January 2027" */
export function formatFullDay(iso: string, timeZone: string): string {
  return formatDate(iso, timeZone, { dateStyle: 'full' });
}

/** "Friday at 19:00" */
export function formatWeekdayTime(iso: string, timeZone: string): string {
  return `${formatDate(iso, timeZone, { weekday: 'long' })} at ${formatTime(iso, timeZone)}`;
}

/** 125 becomes "2:05". */
export function formatCountdown(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

/** "1 seat" or "2 seats" */
export function countSeats(count: number): string {
  return `${count} ${count === 1 ? 'seat' : 'seats'}`;
}

/** "1 booking" or "2 bookings" */
export function countBookings(count: number): string {
  return `${count.toLocaleString('en-GB')} ${count === 1 ? 'booking' : 'bookings'}`;
}

/** ["C-1", "C-2"] becomes "C-1 and C-2". */
export function joinLabels(labels: string[]): string {
  return listFormat.format(labels);
}
