export interface DepthReading {
  depth: number;
  temperature: number;
  /** Index of the stop at or before `y`, and of the next one (equal at both ends). */
  from: number;
  to: number;
  /** 0 to 1 between `from` and `to`. */
  t: number;
}

interface Reading {
  depth: number;
  temperature: number;
}

/**
 * Piecewise linear depth and temperature at scroll position `y` between consecutive reading points
 * (design 7.5). Clamped at both ends. `points` must ascend and match `stops` one to one.
 */
export function interpolate(y: number, points: readonly number[], stops: readonly Reading[]): DepthReading {
  let i = -1;
  for (let k = 0; k < points.length; k++) if (y >= (points[k] as number)) i = k;
  if (i < 0) i = 0;
  const at = (k: number): Reading => stops[k] as Reading;
  const last = points.length - 1;
  if (y <= (points[0] as number) || i >= last) {
    const k = i >= last ? last : 0;
    return { depth: at(k).depth, temperature: at(k).temperature, from: k, to: k, t: 0 };
  }
  const a = points[i] as number;
  const b = points[i + 1] as number;
  const t = b > a ? (y - a) / (b - a) : 0;
  const mix = (p: number, q: number): number => p + (q - p) * t;
  return {
    depth: mix(at(i).depth, at(i + 1).depth),
    temperature: mix(at(i).temperature, at(i + 1).temperature),
    from: i,
    to: i + 1,
    t,
  };
}

const NUMBER = new Intl.NumberFormat('en-US');

/** `formatDepth(4662)` is `"4,662 m"`. */
export const formatDepth = (meters: number): string => `${NUMBER.format(Math.round(meters))} m`;

/** `formatTemp(666)` is `"666 °C"`. */
export const formatTemp = (celsius: number): string => `${Math.round(celsius)} °C`;

/** Frame-rate independent ease toward `target`; `tau` is the time constant in seconds, 0 snaps. */
export function damp(current: number, target: number, tau: number, dt: number): number {
  if (tau <= 0) return target;
  return target + (current - target) * Math.exp(-dt / tau);
}
