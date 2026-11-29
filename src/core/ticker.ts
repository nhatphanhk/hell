import { gsap } from 'gsap';

export type TickFn = (dt: number, time: number) => void;

export interface Ticker {
  /** `fn(dt, time)`: dt in seconds, clamped to 0.1 and multiplied by the time scale; time is the GSAP clock in seconds. */
  add(fn: TickFn): () => void;
  /** Slows or speeds tweens and module updates together (Sloth's Rest uses 0.25). */
  setScale(scale: number): void;
  scale(): number;
}

/** The one frame loop (design 7.2, 3.3). */
export function createTicker(): Ticker {
  gsap.ticker.lagSmoothing(0);
  let scale = 1;
  const fns = new Set<TickFn>();
  gsap.ticker.add((time, deltaMs) => {
    const dt = Math.min(deltaMs / 1000, 0.1) * scale;
    for (const fn of [...fns]) fn(dt, time);
  });
  return {
    add(fn) {
      fns.add(fn);
      return () => fns.delete(fn);
    },
    setScale(next) {
      scale = next;
      gsap.globalTimeline.timeScale(next);
    },
    scale: () => scale,
  };
}
