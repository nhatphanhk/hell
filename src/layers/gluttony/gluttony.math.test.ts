import { describe, expect, it } from 'vitest';
import { GROW_SHARES, GROW_S, gulpTarget, rowShares, sharesAt } from './gluttony.math.ts';

describe('sharesAt', () => {
  it('is 1 at 0 and 4 at 2.5 s, clamped outside', () => {
    expect(sharesAt(0)).toBe(1);
    expect(sharesAt(GROW_S)).toBe(GROW_SHARES);
    expect(sharesAt(-1)).toBe(1);
    expect(sharesAt(10)).toBe(4);
  });
  it('never decreases', () => {
    let prev = 0;
    for (let t = 0; t <= 3; t += 0.05) {
      const s = sharesAt(t);
      expect(s).toBeGreaterThanOrEqual(prev);
      prev = s;
    }
  });
});

describe('gulpTarget', () => {
  it('picks the next tile, and the previous for the last', () => {
    expect([0, 1, 2, 3].map((i) => gulpTarget(i, 5))).toEqual([1, 2, 3, 4]);
    expect(gulpTarget(4, 5)).toBe(3);
  });
});

describe('rowShares', () => {
  it('returns the expected vectors', () => {
    expect(rowShares(-1, -1)).toEqual([1, 1, 1, 1, 1]);
    expect(rowShares(2, -1)).toEqual([1, 1, 4, 1, 1]);
    expect(rowShares(2, 3)).toEqual([1, 1, 4, 0.25, 1]);
    expect(rowShares(4, 3)).toEqual([1, 1, 1, 0.25, 4]);
  });
});
