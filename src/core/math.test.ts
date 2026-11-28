import { describe, expect, it } from 'vitest';
import { clamp, lerp, mapRange, smoothstep } from './math.ts';

describe('math', () => {
  it('clamp', () => {
    expect(clamp(5, 0, 1)).toBe(1);
    expect(clamp(-5, 0, 1)).toBe(0);
    expect(clamp(0.4, 0, 1)).toBe(0.4);
  });
  it('lerp', () => {
    expect(lerp(10, 20, 0)).toBe(10);
    expect(lerp(10, 20, 1)).toBe(20);
    expect(lerp(10, 20, 0.5)).toBe(15);
  });
  it('smoothstep', () => {
    expect(smoothstep(0.3, 0.7, 0.3)).toBe(0);
    expect(smoothstep(0.3, 0.7, 0.7)).toBe(1);
    expect(smoothstep(0.3, 0.7, 0.5)).toBeCloseTo(0.5);
    expect(smoothstep(0.3, 0.7, -1)).toBe(0);
    expect(smoothstep(0.3, 0.7, 2)).toBe(1);
  });
  it('mapRange', () => {
    expect(mapRange(5, 0, 10, 0, 100)).toBe(50);
    expect(mapRange(0, 0, 10, 100, 200)).toBe(100);
    expect(mapRange(15, 0, 10, 0, 100)).toBe(150);
  });
});
