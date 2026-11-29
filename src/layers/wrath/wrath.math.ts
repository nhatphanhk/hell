export const SHAKE_MS = 300;
export const SHAKE_PX = 8;
export const MAX_STRIKES = 3;
export const WINDOW_MS = 1000;
export const MAX_FRACTURES = 8;
export const COOL_S = 2.2;
export const FADE_S = 0.4;
export const DRAW_S = 0.18;

export interface Point {
  x: number;
  y: number;
}
export interface Bounds {
  width: number;
  height: number;
}
export interface Fracture {
  main: Point[];
  branches: Point[][];
}
export interface ShakeStep {
  x: number;
  y: number;
  ms: number;
}

/** Allows at most `max` calls in any `windowMs` window. `now` is in ms. */
export function createRateLimiter(max: number, windowMs: number): (now: number) => boolean {
  const stamps: number[] = [];
  return (now) => {
    while (stamps.length && now - (stamps[0] ?? 0) >= windowMs) stamps.shift();
    if (stamps.length >= max) return false;
    stamps.push(now);
    return true;
  };
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
const JITTER = (25 * Math.PI) / 180;

function walk(rng: () => number, from: Point, heading: number, segments: number, segLen: number, b: Bounds): Point[] {
  const pts: Point[] = [from];
  let at = from;
  let h = heading;
  for (let i = 0; i < segments; i++) {
    h += (rng() * 2 - 1) * JITTER;
    at = { x: clamp(at.x + Math.cos(h) * segLen, 0, b.width), y: clamp(at.y + Math.sin(h) * segLen, 0, b.height) };
    pts.push(at);
  }
  return pts;
}

/** A crack from `origin`: 5-8 main segments, 2-4 branches of 120-320 px, every point inside `bounds`. */
export function fracturePath(rng: () => number, origin: Point, bounds: Bounds): Fracture {
  const start = { x: clamp(origin.x, 0, bounds.width), y: clamp(origin.y, 0, bounds.height) };
  const heading = rng() * Math.PI * 2;
  const segments = 5 + Math.floor(rng() * 4);
  const main = walk(rng, start, heading, segments, 40 + rng() * 30, bounds);
  const count = 2 + Math.floor(rng() * 3);
  const branches: Point[][] = [];
  for (let i = 0; i < count; i++) {
    const from = main[1 + Math.floor(rng() * (main.length - 1))] ?? start;
    const side = rng() < 0.5 ? -1 : 1;
    const length = 120 + rng() * 200;
    branches.push(walk(rng, from, heading + side * (0.5 + rng() * 0.7), 3, length / 3, bounds));
  }
  return { main, branches };
}

/** Six offsets decaying from SHAKE_PX to rest, SHAKE_MS in all. */
export function shakeKeyframes(rng: () => number): ShakeStep[] {
  const n = 6;
  return Array.from({ length: n }, (_, i) => {
    const a = SHAKE_PX * (1 - i / (n - 1));
    const t = rng() * Math.PI * 2;
    return { x: a * Math.cos(t), y: a * Math.sin(t), ms: SHAKE_MS / n };
  });
}

export const toD = (pts: Point[]): string => pts.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('');
