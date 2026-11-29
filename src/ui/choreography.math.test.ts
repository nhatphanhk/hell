import { describe, expect, it } from 'vitest';
import { easeInOutCubic, jumpDuration, stageOf } from './choreography.math.ts';

describe('stageOf', () => {
  it('splits at 0.2 and 0.8', () => {
    expect(stageOf(0)).toBe('entry');
    expect(stageOf(0.199)).toBe('entry');
    expect(stageOf(0.2)).toBe('middle');
    expect(stageOf(0.799)).toBe('middle');
    expect(stageOf(0.8)).toBe('exit');
    expect(stageOf(1)).toBe('exit');
  });
});

describe('jumpDuration', () => {
  it('matches 0, 1, 4 and 7 stops', () => {
    expect(jumpDuration(0)).toBe(0);
    expect(jumpDuration(1)).toBeCloseTo(0.9);
    expect(jumpDuration(4)).toBeCloseTo(1.8);
    expect(jumpDuration(7)).toBeCloseTo(2.7);
  });
  it('never exceeds 3 seconds', () => {
    expect(jumpDuration(20)).toBe(3);
  });
});

describe('easeInOutCubic', () => {
  it('runs from 0 to 1 through 0.5', () => {
    expect(easeInOutCubic(0)).toBe(0);
    expect(easeInOutCubic(0.5)).toBe(0.5);
    expect(easeInOutCubic(1)).toBe(1);
  });
});
