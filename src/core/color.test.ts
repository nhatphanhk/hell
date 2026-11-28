import { describe, expect, it } from 'vitest';
import { contrast, isHex, luminance, mix, parseHex, toHex } from './color.ts';

describe('color', () => {
  it('parses and formats hex', () => {
    expect(parseHex('#ff8000')).toEqual([255, 128, 0]);
    expect(toHex([255, 128, 0])).toBe('#ff8000');
    expect(() => parseHex('#fff')).toThrow();
  });
  it('validates hex', () => {
    expect(isHex('#AbCdEf')).toBe(true);
    expect(isHex('#abc')).toBe(false);
    expect(isHex('red')).toBe(false);
  });
  it('mixes', () => {
    expect(mix('#000000', '#ffffff', 0)).toBe('#000000');
    expect(mix('#000000', '#ffffff', 1)).toBe('#ffffff');
    expect(mix('#000000', '#ffffff', 0.5)).toBe('#808080');
  });
  it('luminance of black and white', () => {
    expect(luminance('#000000')).toBe(0);
    expect(luminance('#ffffff')).toBeCloseTo(1);
  });
  it('contrast of known pairs', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21);
    expect(contrast('#ffffff', '#000000')).toBeCloseTo(21);
    expect(contrast('#777777', '#ffffff')).toBeCloseTo(4.48, 1);
    expect(contrast('#123456', '#123456')).toBe(1);
  });
});
