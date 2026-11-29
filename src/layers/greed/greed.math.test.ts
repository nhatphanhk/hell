import { describe, expect, it } from 'vitest';
import { BUTTON_PULL, hoardFor, LABEL_PULL, magnetOffset, nextGreed } from './greed.math.ts';

describe('magnetOffset', () => {
  it('is zero at and beyond 160 px', () => {
    expect(magnetOffset(160, 0)).toEqual({ button: { x: 0, y: 0 }, label: { x: 0, y: 0 } });
    expect(magnetOffset(120, 120).button).toEqual({ x: 0, y: 0 });
    expect(magnetOffset(-300, 5).label).toEqual({ x: 0, y: 0 });
  });
  it('applies the exact factors inside', () => {
    const m = magnetOffset(100, -40);
    expect(m.button).toEqual({ x: BUTTON_PULL * 100, y: BUTTON_PULL * -40 });
    expect(m.label).toEqual({ x: LABEL_PULL * 100, y: LABEL_PULL * -40 });
    expect(magnetOffset(100, 0).button.x).toBeCloseTo(35);
    expect(magnetOffset(100, 0).label.x).toBeCloseTo(55);
  });
});

describe('nextGreed', () => {
  it('walks 1 to 7 then collapses to 0', () => {
    const seq: number[] = [];
    let l = 0;
    for (let i = 0; i < 9; i++) seq.push((l = nextGreed(l)));
    expect(seq).toEqual([1, 2, 3, 4, 5, 6, 7, 0, 1]);
  });
});

describe('hoardFor', () => {
  it('gives 2^level - 1', () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7].map(hoardFor)).toEqual([0, 1, 3, 7, 15, 31, 63, 127]);
  });
});
