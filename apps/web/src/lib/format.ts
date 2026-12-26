const bdtFormat = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 2 });
const listFormat = new Intl.ListFormat('en-GB');

/** 181783 becomes "1,817.83 BDT". */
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

/** ["C-1", "C-2"] becomes "C-1 and C-2". */
export function joinLabels(labels: string[]): string {
  return listFormat.format(labels);
}
