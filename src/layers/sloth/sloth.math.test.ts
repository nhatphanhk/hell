import { describe, expect, it } from 'vitest';
import { C, IDLE_MS, isOverdamped, K, LAMENT_MIN, lamentStep, settleTime, springStep } from './sloth.math.ts';

describe('springStep', () => {
  it('step response never exceeds the target', () => {
    for (const dt of [1 / 240, 1 / 120, 1 / 60, 0.1]) {
      let s = { x: 0, v: 0 };
      for (let t = 0; t < 12; t += dt) {
        s = springStep(s, 1, dt);
        expect(s.x).toBeLessThanOrEqual(1 + 1e-9);
        expect(s.v).toBeGreaterThanOrEqual(-1e-9);
      }
      expect(s.x).toBeGreaterThan(0.999);
    }
  });
  it('does not move without time and ignores a negative dt', () => {
    expect(springStep({ x: 3, v: 0 }, 9, 0)).toEqual({ x: 3, v: 0 });
    expect(springStep({ x: 3, v: 0 }, 9, -1)).toEqual({ x: 3, v: 0 });
  });
  it('is the same for one big dt or many small ones', () => {
    let a = { x: 0, v: 0 };
    for (let i = 0; i < 60; i++) a = springStep(a, 1, 1 / 60);
    const b = springStep({ x: 0, v: 0 }, 1, 1);
    expect(a.x).toBeCloseTo(b.x, 6);
  });
});

describe('settleTime and isOverdamped', () => {
  it('takes at least 2 s to settle within 2%', () => {
    expect(settleTime(K, C, 0.02)).toBeGreaterThanOrEqual(2);
    expect(settleTime(K, C, 0.02)).toBeLessThan(6);
  });
  it('K = 6, C = 7 is over-damped; a lighter spring is not', () => {
    expect(isOverdamped(K, C)).toBe(true);
    expect(isOverdamped(6, 4)).toBe(false);
  });
});

describe('lamentStep', () => {
  it('fades to 0.3 after 8 s idle and never lower', () => {
    let o = 1;
    for (let t = 0; t < 10; t += 0.1) o = lamentStep(o, IDLE_MS, 0.1);
    expect(o).toBe(LAMENT_MIN);
  });
  it('holds at 1 before 8 s and restores in 1.5 s on input', () => {
    expect(lamentStep(1, IDLE_MS - 1, 1)).toBe(1);
    let o = LAMENT_MIN;
    for (let t = 0; t < 1.5; t += 0.1) o = lamentStep(o, 0, 0.1);
    expect(o).toBeCloseTo(1, 6);
  });
});
