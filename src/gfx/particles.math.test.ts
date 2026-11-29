import { describe, expect, it } from 'vitest';
import { burstCount, capFor, spawnInterval, spawnsDue, targetLive } from './particles.math.ts';

describe('capFor', () => {
  it('is 160 on desktop and 60 on mobile', () => {
    expect(capFor({ mobile: false, lowPower: false })).toBe(160);
    expect(capFor({ mobile: true, lowPower: false })).toBe(60);
  });

  it('halves on low-power devices', () => {
    expect(capFor({ mobile: false, lowPower: true })).toBe(80);
    expect(capFor({ mobile: true, lowPower: true })).toBe(30);
  });
});

describe('targetLive', () => {
  it('scales the cap by density and clamps it', () => {
    expect(targetLive(160, 0.5)).toBe(80);
    expect(targetLive(160, 2)).toBe(160);
    expect(targetLive(160, -1)).toBe(0);
  });
});

describe('burstCount', () => {
  it('never exceeds the free slots', () => {
    expect(burstCount(30, 12)).toBe(12);
    expect(burstCount(5, 12)).toBe(5);
    expect(burstCount(10, 0)).toBe(0);
    expect(burstCount(-3, 4)).toBe(0);
  });
});

describe('spawnsDue', () => {
  it('releases whole spawns and carries the remainder', () => {
    const interval = spawnInterval(10, 5); // 0.5 s
    const a = spawnsDue(0, 0.75, interval, 99);
    expect(a.count).toBe(1);
    const b = spawnsDue(a.carry, 0.25, interval, 99);
    expect(b.count).toBe(1);
  });

  it('is limited by room and drops the debt when full', () => {
    expect(spawnsDue(0, 10, 0.1, 3).count).toBe(3);
    expect(spawnsDue(5, 1, 0.1, 0)).toEqual({ count: 0, carry: 0 });
  });
});
