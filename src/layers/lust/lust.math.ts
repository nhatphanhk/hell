export const FOLLOW = [0.18, 0.1, 0.06] as const;
export const BEND_MAX_PX = 24;
export const BEND_RADIUS_PX = 200;
export const IDLE_ORBIT_MS = 3000;
export const ORBIT_PERIOD_S = 12;
export const ORBIT_RADIUS_FRAC = 0.18;
export const BREATH_PERIOD_S = 4;

/** Per-frame follow factor `f` at 60 fps, converted to a step for `dt` seconds. Two half steps equal one full step. */
export const followFactor = (f: number, dt: number): number => 1 - (1 - f) ** (dt * 60);

/** Pull in px toward the pointer at `distance` px from a pane: 0 at and beyond 200, 24 at 0, linear between. */
export function bendOffset(distance: number): number {
  const d = Math.abs(distance);
  return d >= BEND_RADIUS_PX ? 0 : BEND_MAX_PX * (1 - d / BEND_RADIUS_PX);
}

/** Pane offset and skew (deg) for a pointer at (dx, dy) from the pane's rest center. */
export function bendFor(dx: number, dy: number): { x: number; y: number; skew: number; mag: number } {
  const d = Math.hypot(dx, dy);
  const mag = bendOffset(d);
  if (mag === 0 || d === 0) return { x: 0, y: 0, skew: 0, mag: 0 };
  return { x: (dx / d) * mag, y: (dy / d) * mag, skew: (dx / d) * (mag / BEND_MAX_PX) * 4, mag };
}

/** Idle orbit around the stage center: radius 18% of `size`, one turn per 12 s. */
export function orbit(t: number, size: number): { x: number; y: number } {
  const a = (2 * Math.PI * t) / ORBIT_PERIOD_S;
  const r = ORBIT_RADIUS_FRAC * size;
  return { x: r * Math.cos(a), y: r * Math.sin(a) };
}
