/** The top of a chart: the next number that starts with 1, 2 or 5, so 1143100 becomes 2000000. */
export function roundUp(value: number): number {
  const step = 10 ** Math.floor(Math.log10(value));
  return ([1, 2, 5].find((factor) => factor * step >= value) ?? 10) * step;
}
