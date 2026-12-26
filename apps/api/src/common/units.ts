/** 1 BDT = 100 poisha. */
export function toPoisha(bdt: number): number {
  return Math.round(bdt * 100);
}

/** 1 percent = 100 basis points, so 2.5% becomes 250. */
export function toBasisPoints(percent: number): number {
  return Math.round(percent * 100);
}
