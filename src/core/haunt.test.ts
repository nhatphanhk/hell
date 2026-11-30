// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { STOPS } from '../config/layers.ts';
import type { MotionMode } from './motion.ts';
import { createHaunt } from './haunt.ts';

function makeHarness(initialMode: MotionMode = 'full') {
  let mode: MotionMode = initialMode;
  const ticks: Array<(dt: number, time: number) => void> = [];
  const state = {
    x: 100,
    y: 100,
    nx: 0,
    ny: 0,
    moveAt: 1000,
    downAt: 0,
    keyAt: 0,
    wheelAt: 0,
    scrollAt: 0,
    scrollY: 0,
    lowPower: false,
  };
  const onAtmosphereDread = vi.fn();
  const onWhisper = vi.fn();
  const onCue = vi.fn();

  const haunt = createHaunt({
    stops: STOPS,
    motion: { mode: () => mode },
    pointer: { state },
    ticker: {
      add(fn) {
        ticks.push(fn);
        return () => void ticks.splice(ticks.indexOf(fn), 1);
      },
    },
    onAtmosphereDread,
    onWhisper,
    onCue,
  });

  const step = (dt = 0.2): void => ticks.forEach((fn) => fn(dt, 1));
  const setMode = (next: MotionMode): void => {
    mode = next;
    haunt.setMotion(next);
  };

  return { haunt, state, step, setMode, onAtmosphereDread, onWhisper, onCue };
}

beforeEach(() => {
  vi.useFakeTimers();
  document.body.innerHTML = '';
  document.title = 'Inferno: The Seven Sins';
});

afterEach(() => {
  vi.useRealTimers();
});

describe('createHaunt', () => {
  it('mounts an aria-hidden veil outside main and emits initial HUD whisper', () => {
    const { haunt, onWhisper } = makeHarness('full');
    const veil = document.querySelector<HTMLElement>('[data-test="haunt-veil"]');
    expect(veil).not.toBeNull();
    expect(veil?.getAttribute('aria-hidden')).toBe('true');
    expect(veil?.dataset.state).toBe('dormant');
    expect(onWhisper).toHaveBeenCalled();
    haunt.destroy();
  });

  it('reveals watching eyes and mutates title after idle, then snaps dormant on pointer move', () => {
    const { haunt, state, step } = makeHarness('full');
    vi.advanceTimersByTime(100);
    state.moveAt = performance.now();
    step(0.016);
    haunt.setStop(STOPS[4]!); // envy
    const veil = document.querySelector<HTMLElement>('[data-test="haunt-veil"]')!;

    // Advance beyond idle thresholds (4.5s eyes, 6.5s tab title)
    vi.advanceTimersByTime(7500);
    step(0.2);
    expect(veil.dataset.state).toBe('watching');
    expect(document.querySelector('[data-test="haunt-omen"]')?.textContent).not.toBe('');
    expect(document.title).not.toBe('Inferno: The Seven Sins');

    // Moving the pointer immediately vanishes the apparition and restores title
    vi.advanceTimersByTime(100);
    state.moveAt = performance.now();
    step(0.016);
    expect(veil.dataset.state).toBe('dormant');
    expect(document.title).toBe('Inferno: The Seven Sins');
    haunt.destroy();
  });

  it('suppresses all apparitions, spikes, and title changes in reduced motion', () => {
    const { haunt, step, setMode, onAtmosphereDread } = makeHarness('reduced');
    const veil = document.querySelector<HTMLElement>('[data-test="haunt-veil"]')!;

    vi.advanceTimersByTime(9000);
    step(0.2);
    haunt.spike(0.7, 'BEWARE');
    expect(veil.dataset.state).toBe('dormant');
    expect(document.title).toBe('Inferno: The Seven Sins');
    expect(haunt.dread()).toBe(0);
    expect(onAtmosphereDread).toHaveBeenCalledWith(0, 0);

    setMode('full');
    haunt.spike(0.5, 'IT SEES YOU');
    expect(veil.dataset.state).toBe('spike');
    expect(haunt.dread()).toBeGreaterThan(0.2);

    setMode('reduced');
    expect(veil.dataset.state).toBe('dormant');
    expect(haunt.dread()).toBe(0);
    haunt.destroy();
  });
});
