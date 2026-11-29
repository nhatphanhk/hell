import { describe, expect, it } from 'vitest';
import { createFpsMeter, parseFlags } from './debug.ts';

const OFF = { fps: false, test: false, nogl: false, breakId: null };

describe('parseFlags', () => {
  it('reads the test and fps flags from a debug list', () => {
    expect(parseFlags('?debug=fps,test')).toEqual({ ...OFF, fps: true, test: true });
  });
  it('reads break with a layer id', () => {
    expect(parseFlags('?break=pride')).toEqual({ ...OFF, breakId: 'pride' });
  });
  it('ignores an unknown break id, including the surface', () => {
    expect(parseFlags('?break=nowhere').breakId).toBeNull();
    expect(parseFlags('?break=surface').breakId).toBeNull();
  });
  it('defaults everything off', () => {
    expect(parseFlags('')).toEqual(OFF);
    expect(parseFlags('?debug=')).toEqual(OFF);
  });
  it('combines flags', () => {
    expect(parseFlags('?debug=test&break=sloth')).toEqual({ ...OFF, test: true, breakId: 'sloth' });
  });
  it('reads nogl as a bare parameter', () => {
    expect(parseFlags('?nogl').nogl).toBe(true);
    expect(parseFlags('?debug=fps&nogl&break=wrath')).toEqual({ fps: true, test: false, nogl: true, breakId: 'wrath' });
  });
});

describe('createFpsMeter', () => {
  it('reports the latest frame and the average', () => {
    const m = createFpsMeter();
    m.sample(1 / 60);
    m.sample(1 / 30);
    const { fps, average } = m.read();
    expect(fps).toBeCloseTo(30);
    expect(average).toBeCloseTo(2 / (1 / 60 + 1 / 30));
  });
  it('forgets frames older than 10 s', () => {
    const m = createFpsMeter();
    for (let i = 0; i < 600; i++) m.sample(1 / 30); // 20 s at 30 fps
    for (let i = 0; i < 600; i++) m.sample(1 / 60); // 10 s at 60 fps
    expect(m.read().average).toBeCloseTo(60, 0);
  });
});
