import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../core/rng.ts';
import { createRateLimiter, fracturePath, MAX_STRIKES, SHAKE_MS, SHAKE_PX, shakeKeyframes, WINDOW_MS } from './wrath.math.ts';

describe('createRateLimiter', () => {
  it('allows 3, blocks the 4th, allows again after the window', () => {
    const ok = createRateLimiter(MAX_STRIKES, WINDOW_MS);
    expect([0, 100, 200].map(ok)).toEqual([true, true, true]);
    expect(ok(300)).toBe(false);
    expect(ok(999)).toBe(false);
    expect(ok(1000)).toBe(true);
  });
  it('lets 10 calls inside one second register 3', () => {
    const ok = createRateLimiter(3, 1000);
    expect(Array.from({ length: 10 }, (_, i) => ok(i * 90)).filter(Boolean)).toHaveLength(3);
  });
});

describe('fracturePath', () => {
  const bounds = { width: 600, height: 400 };
  it('keeps every point in bounds with 5-8 segments and 2-4 branches', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const rng = mulberry32(seed);
      const origin = { x: rng() * 700 - 50, y: rng() * 500 - 50 };
      const f = fracturePath(rng, origin, bounds);
      expect(f.main.length - 1).toBeGreaterThanOrEqual(5);
      expect(f.main.length - 1).toBeLessThanOrEqual(8);
      expect(f.branches.length).toBeGreaterThanOrEqual(2);
      expect(f.branches.length).toBeLessThanOrEqual(4);
      for (const p of [...f.main, ...f.branches.flat()]) {
        expect(p.x).toBeGreaterThanOrEqual(0);
        expect(p.x).toBeLessThanOrEqual(bounds.width);
        expect(p.y).toBeGreaterThanOrEqual(0);
        expect(p.y).toBeLessThanOrEqual(bounds.height);
      }
    }
  });
});

describe('shakeKeyframes', () => {
  it('has 6 steps, never over 8 px, 300 ms in all, ending at rest', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const k = shakeKeyframes(mulberry32(seed));
      expect(k).toHaveLength(6);
      expect(k.reduce((s, v) => s + v.ms, 0)).toBeCloseTo(SHAKE_MS, 6);
      for (const v of k) expect(Math.hypot(v.x, v.y)).toBeLessThanOrEqual(SHAKE_PX + 1e-9);
      expect(Math.hypot(k[5]!.x, k[5]!.y)).toBeCloseTo(0, 9);
    }
  });
});
