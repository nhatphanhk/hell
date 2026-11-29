/** Sloth constants (design 11.7). */
export const K = 6;
export const C = 7;
export const MAX_STEP_S = 1 / 120;
export const FADE_IN_S = 5;
export const IDLE_MS = 8000;
export const LAMENT_MIN = 0.3;
export const LAMENT_FADE_S = 4;
export const LAMENT_RESTORE_S = 1.5;
export const REST_SCALE = 0.25;
export const SHARDS = 6;

export interface Spring1 {
  x: number;
  v: number;
}

/** `x'' = -k (x - target) - c x'`, semi-implicit Euler in steps of at most `MAX_STEP_S`. Returns a new state. */
export function springStep(s: Spring1, target: number, dt: number, k = K, c = C): Spring1 {
  let { x, v } = s;
  let left = Math.max(dt, 0);
  while (left > 1e-9) {
    const h = Math.min(left, MAX_STEP_S);
    v += (-k * (x - target) - c * v) * h;
    x += v * h;
    left -= h;
  }
  return { x, v };
}

/** `c^2 > 4k`: two real decay rates, so no oscillation. */
export const isOverdamped = (k: number, c: number): boolean => c * c > 4 * k;

/** Seconds for the unit step response from rest to stay within `tol` of 1. */
export function settleTime(k: number, c: number, tol: number, step = MAX_STEP_S): number {
  let s: Spring1 = { x: 0, v: 0 };
  let last = 0;
  for (let t = step; t < 60; t += step) {
    s = springStep(s, 1, step, k, c);
    if (Math.abs(s.x - 1) > tol) last = t;
  }
  return last + step;
}

/** Lament opacity after `dt` seconds: toward `LAMENT_MIN` while idle, back to 1 on input. */
export function lamentStep(opacity: number, idleMs: number, dt: number): number {
  const range = 1 - LAMENT_MIN;
  if (idleMs >= IDLE_MS) return Math.max(LAMENT_MIN, opacity - (range / LAMENT_FADE_S) * dt);
  return Math.min(1, opacity + (range / LAMENT_RESTORE_S) * dt);
}

/** Where each shard rests relative to the pointer, in fractions of the stage size. */
export const FORMATION: ReadonlyArray<{ x: number; y: number; size: number; rot: number }> = [
  { x: -0.3, y: -0.18, size: 4.5, rot: -14 },
  { x: -0.12, y: 0.2, size: 3, rot: 22 },
  { x: 0.05, y: -0.28, size: 3.5, rot: 8 },
  { x: 0.2, y: 0.12, size: 5, rot: -30 },
  { x: 0.34, y: -0.1, size: 2.8, rot: 40 },
  { x: -0.4, y: 0.3, size: 3.2, rot: -6 },
];
