const bdtFormat = new Intl.NumberFormat('en-GB', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  trailingZeroDisplay: 'stripIfInteger',
  signDisplay: 'negative', // Shows a discount of zero as "0" and not as "-0".
});
const listFormat = new Intl.ListFormat('en-GB');

/** 34380 becomes "343.80 BDT" and 722000 becomes "7,220 BDT". */
export function formatBdt(poisha: number): string {
  return `${bdtFormat.format(poisha / 100)} BDT`;
}

/** Every date uses the time zone of the event, wherever the customer is. */
function formatDate(iso: string, timeZone: string, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat('en-GB', { timeZone, ...options }).format(new Date(iso));
}

/** "Friday 15 January 2027 at 19:00" */
export function formatDateTime(iso: string, timeZone: string): string {
  return formatDate(iso, timeZone, { dateStyle: 'full', timeStyle: 'short' });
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

/** ["C-1", "C-2"] becomes "C-1 and C-2". */
export function joinLabels(labels: string[]): string {
  return listFormat.format(labels);
}
