// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { createMotion, resolveMotion } from './motion.ts';

describe('resolveMotion', () => {
  it.each([
    [false, null, 'full'],
    [true, null, 'reduced'],
    [false, 'reduced', 'reduced'],
    [true, 'full', 'full'],
    [true, 'reduced', 'reduced'],
    [false, 'full', 'full'],
  ] as const)('os %s, override %s -> %s', (os, override, expected) => {
    expect(resolveMotion(os, override)).toBe(expected);
  });
});

function fakeMedia(matches: boolean) {
  const listeners: Array<() => void> = [];
  const media = {
    matches,
    addEventListener: (_t: string, fn: () => void) => listeners.push(fn),
  } as unknown as MediaQueryList;
  return {
    media,
    set(v: boolean) {
      (media as { matches: boolean }).matches = v;
      listeners.forEach((fn) => fn());
    },
  };
}

describe('createMotion', () => {
  it('reads the OS setting and writes data-motion', () => {
    const root = document.createElement('html');
    const m = createMotion(root, fakeMedia(true).media);
    expect(m.mode()).toBe('reduced');
    expect(root.dataset.motion).toBe('reduced');
  });

  it('applies an OS change without an override', () => {
    const root = document.createElement('html');
    const os = fakeMedia(false);
    const m = createMotion(root, os.media);
    const fn = vi.fn();
    m.onChange(fn);
    os.set(true);
    expect(root.dataset.motion).toBe('reduced');
    expect(fn).toHaveBeenCalledWith('reduced');
  });

  it('keeps the override when the OS changes, and clears it', () => {
    const root = document.createElement('html');
    const os = fakeMedia(false);
    const m = createMotion(root, os.media);
    m.setOverride('reduced');
    const fn = vi.fn();
    m.onChange(fn);
    os.set(true);
    os.set(false);
    expect(m.mode()).toBe('reduced');
    expect(fn).not.toHaveBeenCalled();
    m.setOverride(null);
    expect(m.mode()).toBe('full');
    expect(fn).toHaveBeenCalledWith('full');
  });
});
