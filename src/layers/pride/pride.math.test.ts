import { describe, expect, it } from 'vitest';
import { driftPath, sheenFor, tiltFor } from './pride.math.ts';

describe('tiltFor', () => {
  it('clamps to 12 degrees for inputs beyond 1', () => {
    expect(tiltFor(5, -9)).toEqual({ x: 12, y: 12 });
    expect(tiltFor(-5, 9)).toEqual({ x: -12, y: -12 });
  });
  it('leans toward the pointer and is flat at the center', () => {
    expect(tiltFor(0.5, 0).y).toBe(6);
    expect(tiltFor(0, 0.5).x).toBe(-6);
    expect(tiltFor(0, 0).y).toBe(0);
  });
});

describe('sheenFor', () => {
  it('opposes nx', () => {
    expect(sheenFor(1)).toBeLessThan(0);
    expect(sheenFor(-1)).toBeGreaterThan(0);
    expect(sheenFor(3)).toBe(sheenFor(1));
  });
});

describe('driftPath', () => {
  it('stays within -1..1', () => {
    for (let t = 0; t < 500; t += 0.37) {
      const p = driftPath(t);
      expect(Math.abs(p.x)).toBeLessThanOrEqual(1);
      expect(Math.abs(p.y)).toBeLessThanOrEqual(1);
    }
  });
});
