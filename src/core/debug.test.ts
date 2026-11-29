import { describe, expect, it } from 'vitest';
import { parseFlags } from './debug.ts';

describe('parseFlags', () => {
  it('reads the test flag from a debug list', () => {
    expect(parseFlags('?debug=fps,test')).toEqual({ test: true, breakId: null });
  });
  it('reads break with a layer id', () => {
    expect(parseFlags('?break=pride')).toEqual({ test: false, breakId: 'pride' });
  });
  it('ignores an unknown break id, including the surface', () => {
    expect(parseFlags('?break=nowhere').breakId).toBeNull();
    expect(parseFlags('?break=surface').breakId).toBeNull();
  });
  it('defaults everything off', () => {
    expect(parseFlags('')).toEqual({ test: false, breakId: null });
    expect(parseFlags('?debug=')).toEqual({ test: false, breakId: null });
  });
  it('combines flags', () => {
    expect(parseFlags('?debug=test&break=sloth')).toEqual({ test: true, breakId: 'sloth' });
  });
});
