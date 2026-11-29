import { describe, expect, it } from 'vitest';
import { damp, formatDepth, formatTemp, interpolate } from './depth.ts';

const stops = [
  { depth: 0, temperature: 18 },
  { depth: 666, temperature: 111 },
  { depth: 1332, temperature: 222 },
];
const points = [0, 1000, 3000];

describe('interpolate', () => {
  it('returns the stop values at a reading point', () => {
    expect(interpolate(1000, points, stops)).toMatchObject({ depth: 666, temperature: 111, from: 1, to: 2, t: 0 });
    expect(interpolate(0, points, stops)).toMatchObject({ depth: 0, temperature: 18 });
  });

  it('is linear between two points', () => {
    const r = interpolate(2000, points, stops);
    expect(r.depth).toBeCloseTo(999);
    expect(r.temperature).toBeCloseTo(166.5);
    expect(r).toMatchObject({ from: 1, to: 2, t: 0.5 });
  });

  it('clamps beyond both ends', () => {
    expect(interpolate(-50, points, stops)).toMatchObject({ depth: 0, temperature: 18 });
    expect(interpolate(9000, points, stops)).toMatchObject({ depth: 1332, temperature: 222, from: 2, to: 2 });
  });

  it('survives equal points', () => {
    expect(interpolate(5, [0, 5, 5], stops).depth).toBe(1332);
    expect(Number.isFinite(interpolate(5, [0, 0, 9], stops).depth)).toBe(true);
  });
});

describe('format', () => {
  it('formats depth and temperature', () => {
    expect(formatDepth(0)).toBe('0 m');
    expect(formatDepth(1332)).toBe('1,332 m');
    expect(formatDepth(4661.6)).toBe('4,662 m');
    expect(formatTemp(18)).toBe('18 °C');
    expect(formatTemp(665.7)).toBe('666 °C');
  });
});

describe('damp', () => {
  it('returns the target when tau is 0', () => {
    expect(damp(10, 50, 0, 0.016)).toBe(50);
  });

  it('converges toward the target without overshoot', () => {
    let v = 0;
    for (let i = 0; i < 120; i++) {
      const next = damp(v, 100, 0.15, 1 / 60);
      expect(next).toBeGreaterThan(v);
      expect(next).toBeLessThanOrEqual(100);
      v = next;
    }
    expect(v).toBeGreaterThan(99.9);
  });

  it('does not depend on the frame rate', () => {
    let a = 0;
    for (let i = 0; i < 60; i++) a = damp(a, 100, 0.3, 1 / 60);
    let b = 0;
    for (let i = 0; i < 30; i++) b = damp(b, 100, 0.3, 1 / 30);
    expect(a).toBeCloseTo(b, 6);
  });
});
