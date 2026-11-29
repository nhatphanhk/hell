import { describe, expect, it } from 'vitest';
import { STOPS } from '../config/layers.ts';
import { blendAt, blendCurve, blendStops, toLinear } from './atmosphere.math.ts';

const [a, b] = [STOPS[1]!, STOPS[7]!];

describe('blendStops', () => {
  it('returns the first stop at t = 0 and the second at t = 1', () => {
    const at0 = blendStops(a, b, 0);
    expect(at0.deep).toEqual(toLinear(a.palette.bgDeep));
    expect(at0.smoke).toBe(a.atmosphere.smoke);
    expect(at0.speed).toBe(a.atmosphere.speed);
    const at1 = blendStops(a, b, 1);
    expect(at1.mid).toEqual(toLinear(b.palette.surface));
    expect(at1.accent).toEqual(toLinear(b.palette.accentAlt));
    expect(at1.frost).toBe(b.atmosphere.frost);
    expect(at1.pointerGlow).toBe(b.atmosphere.pointerGlow);
  });

  it('mixes colors in linear light, not in sRGB', () => {
    const black = { palette: { ...a.palette, bgDeep: '#000000' as const }, atmosphere: a.atmosphere };
    const white = { palette: { ...a.palette, bgDeep: '#ffffff' as const }, atmosphere: a.atmosphere };
    const mid = blendStops(black, white, 0.5).deep;
    expect(mid[0]).toBeCloseTo(0.5, 6);
    // 0.5 in linear light is about 188 of 255 in sRGB, not 128.
    expect(mid[0] ** (1 / 2.2) * 255).toBeGreaterThan(180);
  });
});

describe('blendCurve', () => {
  it('is 0 and 1 at the ends and flat outside 0.3 to 0.7', () => {
    expect(blendCurve(0)).toBe(0);
    expect(blendCurve(0.3)).toBe(0);
    expect(blendCurve(0.7)).toBe(1);
    expect(blendCurve(1)).toBe(1);
  });
  it('never decreases', () => {
    let prev = -1;
    for (let i = 0; i <= 100; i++) {
      const v = blendCurve(i / 100);
      expect(v).toBeGreaterThanOrEqual(prev);
      prev = v;
    }
  });
});

describe('blendAt', () => {
  const points = STOPS.map((_, i) => i * 1000);
  it('equals a stop exactly at its reading point and before the first', () => {
    expect(blendAt(3000, points, STOPS).heat).toBe(STOPS[3]!.atmosphere.heat);
    expect(blendAt(-50, points, STOPS).smoke).toBe(STOPS[0]!.atmosphere.smoke);
  });
  it('is halfway between two stops at the middle of their span', () => {
    const v = blendAt(2500, points, STOPS);
    expect(v.heat).toBeCloseTo((STOPS[2]!.atmosphere.heat + STOPS[3]!.atmosphere.heat) / 2, 9);
  });
});
