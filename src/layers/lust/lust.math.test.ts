import { describe, expect, it } from 'vitest';
import { bendFor, bendOffset, followFactor, FOLLOW, orbit, ORBIT_PERIOD_S } from './lust.math.ts';

describe('followFactor', () => {
  it('equals the per-frame factor at 60 fps', () => {
    for (const f of FOLLOW) expect(followFactor(f, 1 / 60)).toBeCloseTo(f, 12);
  });
  it('two half steps equal one full step', () => {
    for (const f of FOLLOW) {
      for (const dt of [1 / 120, 1 / 60, 0.05]) {
        const half = followFactor(f, dt / 2);
        const twoHalves = 1 - (1 - half) * (1 - half);
        expect(Math.abs(twoHalves - followFactor(f, dt))).toBeLessThan(1e-9);
      }
    }
  });
});

describe('bendOffset', () => {
  it('is 0 at and beyond 200 px', () => {
    expect(bendOffset(200)).toBe(0);
    expect(bendOffset(500)).toBe(0);
  });
  it('is at most 24 and grows as distance shrinks', () => {
    expect(bendOffset(0)).toBe(24);
    let prev = 0;
    for (let d = 199; d >= 0; d -= 7) {
      const v = bendOffset(d);
      expect(v).toBeLessThanOrEqual(24);
      expect(v).toBeGreaterThanOrEqual(prev);
      prev = v;
    }
    expect(bendOffset(50)).toBeCloseTo(18);
  });
});

describe('bendFor', () => {
  it('points toward the pointer and is zero when far', () => {
    const b = bendFor(50, 0);
    expect(b.x).toBeCloseTo(18);
    expect(b.y).toBe(0);
    expect(bendFor(300, 0)).toEqual({ x: 0, y: 0, skew: 0, mag: 0 });
  });
});

describe('orbit', () => {
  it('keeps radius 18% of the size', () => {
    for (const t of [0, 1.3, 5, 9.9]) {
      const p = orbit(t, 500);
      expect(Math.hypot(p.x, p.y)).toBeCloseTo(90);
    }
  });
  it('repeats every 12 s', () => {
    const a = orbit(2.5, 400);
    const b = orbit(2.5 + ORBIT_PERIOD_S, 400);
    expect(b.x).toBeCloseTo(a.x);
    expect(b.y).toBeCloseTo(a.y);
  });
});
