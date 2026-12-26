/** "C-7" becomes row "C" and number 7. The last dash splits them, so a row name may have a dash. */
export function parseSeatLabel(label: string): { row: string; number: number } {
  const dash = label.lastIndexOf('-');
  return { row: label.slice(0, dash), number: Number(label.slice(dash + 1)) };
}

export function formatSeatLabel(row: string, number: number): string {
  return `${row}-${number}`;
}

/** ["D-1", "D-4"] becomes "D-1 and D-4". */
export function joinLabels(labels: string[]): string {
  return new Intl.ListFormat('en-GB').format(labels);
}
