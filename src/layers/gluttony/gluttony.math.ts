export const TILES = 5;
export const GROW_SHARES = 4;
export const GROW_S = 2.5;
export const GULP_SHARE = 0.25;
export const GULP_S = 0.4;
export const RELAX_S = 0.8;
export const COLUMN_PX = 480;

/** Shares of a feeding tile `t` seconds after it began to grow: 1 at 0, 4 at 2.5 s, slow then greedy (power1.in). */
export function sharesAt(t: number): number {
  const p = Math.min(1, Math.max(0, t / GROW_S));
  return 1 + (GROW_SHARES - 1) * p * p;
}

/** The neighbor a full tile eats: the next tile, or the previous one for the last tile. */
export const gulpTarget = (i: number, n: number = TILES): number => (i + 1 < n ? i + 1 : i - 1);

/** Share vector for a row; `grown` is at 4, `gulped` at 0.25, the rest at 1. Pass -1 for none. */
export function rowShares(grown: number, gulped: number, n: number = TILES): number[] {
  return Array.from({ length: n }, (_, i) => (i === grown ? GROW_SHARES : i === gulped ? GULP_SHARE : 1));
}
