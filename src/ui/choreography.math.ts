/** Shared choreography numbers (design 8.2, 8.3). Pure, so they can be tested without a DOM. */

/** Progress at which the entry stage ends and the layer is fully revealed. */
export const ENTRY_END = 0.2;
/** Progress at which the exit stage begins. */
export const EXIT_START = 0.8;
/** Progress at which the hint starts to fade in. */
export const HINT_IN = 0.12;
/** Pin length in viewport heights (`end: '+=150%'`). */
export const PIN_LENGTH = 1.5;

export type Stage = 'entry' | 'middle' | 'exit';

/** Entry below 0.2, exit from 0.8, middle between. */
export function stageOf(progress: number): Stage {
  if (progress < ENTRY_END) return 'entry';
  return progress < EXIT_START ? 'middle' : 'exit';
}

/** Seconds for a jump across `n` stops: 0, 0.9, then +0.3 per extra stop, never above 3. */
export function jumpDuration(n: number): number {
  return n <= 0 ? 0 : Math.min(3, 0.9 + 0.3 * (n - 1));
}

export function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
}
