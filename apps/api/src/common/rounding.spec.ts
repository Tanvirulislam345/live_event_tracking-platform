import { describe, expect, it } from 'vitest';
import { percentOf, roundToWholeBdt } from './rounding.js';

describe('rounding', () => {
  it('rounds a percentage half up to a whole poisha', () => {
    expect(percentOf(100, 450)).toBe(5); // 4.5
    expect(percentOf(100, 449)).toBe(4); // 4.49
  });

  it('rounds half up to whole BDT', () => {
    expect(roundToWholeBdt(444_350)).toBe(444_400);
    expect(roundToWholeBdt(444_349)).toBe(444_300);
  });
});
