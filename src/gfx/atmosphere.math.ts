import type { StopConfig } from '../config/schema.ts';
import { parseHex, type Rgb } from '../core/color.ts';
import { interpolate } from '../core/depth.ts';
import { lerp, smoothstep } from '../core/math.ts';

/** Linear-light RGB, each channel 0 to 1. */
export type Linear = [r: number, g: number, b: number];

export interface AtmosphereValues {
  deep: Linear;
  mid: Linear;
  accent: Linear;
  smoke: number;
  heat: number;
  frost: number;
  grain: number;
  vignette: number;
  speed: number;
  pointerGlow: number;
}

type Look = Pick<StopConfig, 'palette' | 'atmosphere'>;

const channel = (v: number): number => {
  const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

/** sRGB hex to linear light. */
export const toLinear = (hex: string): Linear => parseHex(hex).map(channel) as Rgb;

/** Exact at both ends, so t = 0 and t = 1 return the stops' own values. */
const mixN = (a: number, b: number, t: number): number => (t <= 0 ? a : t >= 1 ? b : lerp(a, b, t));

const mixLinear = (a: Linear, b: Linear, t: number): Linear => [mixN(a[0], b[0], t), mixN(a[1], b[1], t), mixN(a[2], b[2], t)];

/** The eased blend between two reading points: the air changes most while a boundary crosses the screen (design 8.3). */
export const blendCurve = (t: number): number => smoothstep(0.3, 0.7, t);

/** Mixes every color (in linear light) and parameter of two stops. `t` is the already eased blend. */
export function blendStops(a: Look, b: Look, t: number): AtmosphereValues {
  const { palette: pa, atmosphere: aa } = a;
  const { palette: pb, atmosphere: ab } = b;
  return {
    deep: mixLinear(toLinear(pa.bgDeep), toLinear(pb.bgDeep), t),
    mid: mixLinear(toLinear(pa.surface), toLinear(pb.surface), t),
    accent: mixLinear(toLinear(pa.accentAlt), toLinear(pb.accentAlt), t),
    smoke: mixN(aa.smoke, ab.smoke, t),
    heat: mixN(aa.heat, ab.heat, t),
    frost: mixN(aa.frost, ab.frost, t),
    grain: mixN(aa.grain, ab.grain, t),
    vignette: mixN(aa.vignette, ab.vignette, t),
    speed: mixN(aa.speed, ab.speed, t),
    pointerGlow: mixN(aa.pointerGlow, ab.pointerGlow, t),
  };
}

/** The air at scroll position `y`, given each stop's reading point. */
export function blendAt(y: number, points: readonly number[], stops: readonly StopConfig[]): AtmosphereValues {
  const r = interpolate(y, points, stops);
  return blendStops(stops[r.from] as StopConfig, stops[r.to] as StopConfig, blendCurve(r.t));
}
