const POISHA_PER_BDT = 100;
const BPS_PER_WHOLE = 10_000;

/** Takes a percentage of an amount and rounds half up to a whole poisha. */
export function percentOf(poisha: number, bps: number): number {
  return divideHalfUp(poisha * bps, BPS_PER_WHOLE);
}

/** Rounds half up to whole BDT. The result is still in poisha. */
export function roundToWholeBdt(poisha: number): number {
  return divideHalfUp(poisha, POISHA_PER_BDT) * POISHA_PER_BDT;
}

/** Adding half of the divisor first turns "round down" into "round half up". */
function divideHalfUp(value: number, divisor: number): number {
  return Math.floor((value + divisor / 2) / divisor);
}
