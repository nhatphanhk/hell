export const PUPIL_MAX = 0.35;
export const LEAN_DEG = 6;
export const COVET_SHARE = 0.4;
export const BLINK_MIN_S = 2;
export const BLINK_MAX_S = 6;
export const BLINK_MS = 160;
export const MIMIC_TAU = 0.15;

/** Pupil offset in px toward (dx, dy) from the eye center: the full distance up to 35% of `radius`, never more. */
export function pupilOffset(dx: number, dy: number, radius: number): { x: number; y: number } {
  const d = Math.hypot(dx, dy);
  if (d === 0) return { x: 0, y: 0 };
  const m = Math.min(d, radius * PUPIL_MAX);
  return { x: (dx / d) * m, y: (dy / d) * m };
}

/**
 * Card `i` gives 40% of its glow to its neighbors, split evenly; the total stays the same.
 * An edge card has one neighbor, which takes the whole share.
 */
export function covet(i: number, glows: readonly number[]): number[] {
  const out = [...glows];
  const own = out[i];
  if (own === undefined) return out;
  const near = [i - 1, i + 1].filter((n) => n >= 0 && n < out.length);
  if (near.length === 0) return out;
  const moved = own * COVET_SHARE;
  out[i] = own - moved;
  for (const n of near) out[n] = (out[n] as number) + moved / near.length;
  return out;
}

/** Lean in degrees for card `n` while card `i` is coveted: +6 on the left neighbor, -6 on the right, else 0. */
export function leanFor(n: number, i: number | null): number {
  if (i === null) return 0;
  if (n === i - 1) return LEAN_DEG;
  if (n === i + 1) return -LEAN_DEG;
  return 0;
}

/** Seconds until the next blink: 2 + 4 * rng(), with rng in [0, 1). */
export const nextBlinkDelay = (rng: () => number): number => {
  const r = Math.min(Math.max(rng(), 0), 1);
  return BLINK_MIN_S + (BLINK_MAX_S - BLINK_MIN_S) * r;
};

/** Reflect x across the vertical line at `centerX`. */
export const mirrorX = (x: number, centerX: number): number => 2 * centerX - x;
