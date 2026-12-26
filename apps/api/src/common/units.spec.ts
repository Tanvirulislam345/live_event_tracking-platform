import { describe, expect, it } from 'vitest';
import { toBasisPoints, toPoisha } from './units.js';

describe('units', () => {
  it('stays exact where a float multiplication would not', () => {
    expect(19.99 * 100).not.toBe(1_999);
    expect(toPoisha(19.99)).toBe(1_999);
    expect(toBasisPoints(2.5)).toBe(250);
  });
});
