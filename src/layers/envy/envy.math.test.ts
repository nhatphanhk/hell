import { describe, expect, it } from 'vitest';
import { covet, leanFor, mirrorX, nextBlinkDelay, pupilOffset } from './envy.math.ts';

describe('pupilOffset', () => {
  it('never goes beyond 35% of the radius', () => {
    for (const [dx, dy] of [[1000, 0], [0, -900], [300, 400], [-5000, 5000], [1, 1]] as const) {
      const p = pupilOffset(dx, dy, 40);
      expect(Math.hypot(p.x, p.y)).toBeLessThanOrEqual(14 + 1e-9);
    }
  });
  it('points at the target and is zero on it', () => {
    const p = pupilOffset(100, 0, 40);
    expect(p.x).toBeCloseTo(14);
    expect(p.y).toBeCloseTo(0);
    expect(pupilOffset(0, 0, 40)).toEqual({ x: 0, y: 0 });
    expect(pupilOffset(3, 4, 40)).toEqual({ x: 3, y: 4 });
  });
});

describe('covet', () => {
  it('moves 40% and keeps the total', () => {
    const out = covet(1, [1, 1, 1, 1]);
    expect(out[1]).toBeCloseTo(0.6);
    expect(out[0]).toBeCloseTo(1.2);
    expect(out[2]).toBeCloseTo(1.2);
    expect(out[3]).toBe(1);
    expect(out.reduce((a, b) => a + b, 0)).toBeCloseTo(4);
  });
  it('gives an edge card one neighbor that takes the whole share', () => {
    const left = covet(0, [1, 1, 1, 1]);
    expect(left[0]).toBeCloseTo(0.6);
    expect(left[1]).toBeCloseTo(1.4);
    const right = covet(3, [1, 1, 1, 1]);
    expect(right[3]).toBeCloseTo(0.6);
    expect(right[2]).toBeCloseTo(1.4);
  });
  it('does not change its input and ignores a bad index', () => {
    const g = [1, 1];
    covet(0, g);
    expect(g).toEqual([1, 1]);
    expect(covet(5, g)).toEqual([1, 1]);
  });
});

describe('leanFor', () => {
  it('leans neighbors toward the coveted card by 6 deg', () => {
    expect(leanFor(0, 1)).toBe(6);
    expect(leanFor(2, 1)).toBe(-6);
    expect(leanFor(1, 1)).toBe(0);
    expect(leanFor(3, 1)).toBe(0);
    expect(leanFor(0, null)).toBe(0);
  });
});

describe('nextBlinkDelay', () => {
  it('stays in [2, 6]', () => {
    for (const r of [0, 0.25, 0.5, 0.999, 1, -1, 2]) {
      const d = nextBlinkDelay(() => r);
      expect(d).toBeGreaterThanOrEqual(2);
      expect(d).toBeLessThanOrEqual(6);
    }
    expect(nextBlinkDelay(() => 0.5)).toBe(4);
  });
});

describe('mirrorX', () => {
  it('reflects across the center line', () => {
    expect(mirrorX(300, 500)).toBe(700);
    expect(mirrorX(500, 500)).toBe(500);
    expect(mirrorX(900, 500)).toBe(100);
  });
});
