import { clamp } from '../../core/math.ts';

export const MAX_TILT_DEG = 12;
export const PERSPECTIVE_PX = 1200;
export const SPOT_RADIUS_PX = 140;
export const SPOT_RADIUS_NARROW_PX = 90;
export const IDLE_DRIFT_MS = 3000;
export const TILT_TAU = 0.12;
export const SPOT_TAU = 0.08;
export const REVEAL_TAU = 0.2;
const SHEEN_SPAN = 40;

/** Mirror tilt in degrees toward the pointer; `nx` and `ny` run -1..1 and anything beyond is clamped. */
export function tiltFor(nx: number, ny: number): { x: number; y: number } {
  return { x: -clamp(ny, -1, 1) * MAX_TILT_DEG, y: clamp(nx, -1, 1) * MAX_TILT_DEG };
}

/** Sheen offset from center, in percent of the mirror; it moves against the pointer. */
export function sheenFor(nx: number): number {
  return -clamp(nx, -1, 1) * SHEEN_SPAN;
}

/** Slow Lissajous path, both axes in -1..1. A full cycle takes far longer than 10 s. */
export function driftPath(t: number): { x: number; y: number } {
  return { x: Math.sin(0.3 * t), y: Math.sin(0.47 * t) };
}
