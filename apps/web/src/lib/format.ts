const bdtFormat = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 2 });
const listFormat = new Intl.ListFormat('en-GB');

/** 181783 becomes "1,817.83 BDT". */
export function formatBdt(poisha: number): string {
  return `${bdtFormat.format(poisha / 100)} BDT`;
}

/** Shows the local time of the event, wherever the customer is. */
export function formatDateTime(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    dateStyle: 'full',
    timeStyle: 'short',
    timeZone,
  }).format(new Date(iso));
}

export function formatTime(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat('en-GB', { timeStyle: 'short', timeZone }).format(new Date(iso));
}

/** ["C-1", "C-2"] becomes "C-1 and C-2". */
export function joinLabels(labels: string[]): string {
  return listFormat.format(labels);
}
