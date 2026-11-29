import { clamp } from '../core/math.ts';

export const CAP_DESKTOP = 160;
export const CAP_MOBILE = 60;

export interface DeviceClass {
  mobile: boolean;
  lowPower: boolean;
}

/** Particle pool size: 160 desktop, 60 mobile, halved on low-power devices (criterion 18.6). */
export function capFor({ mobile, lowPower }: DeviceClass): number {
  const base = mobile ? CAP_MOBILE : CAP_DESKTOP;
  return lowPower ? base / 2 : base;
}

/** How many particles a stop wants alive: its density is a fraction of the cap. */
export const targetLive = (cap: number, density: number): number => Math.round(cap * clamp(density, 0, 1));

/** A burst takes only free slots. */
export const burstCount = (requested: number, free: number): number =>
  Math.max(0, Math.min(Math.floor(requested), Math.floor(free)));

/** Seconds between spawns that keep `target` particles alive when each lives `life` seconds. */
export const spawnInterval = (target: number, life: number): number => life / Math.max(1, target);

/**
 * Spawns owed after `dt` seconds. `room` is the number of free slots below the target;
 * with no room the debt is dropped so a stalled pool does not release a flood later.
 */
export function spawnsDue(carry: number, dt: number, interval: number, room: number): { count: number; carry: number } {
  if (room <= 0) return { count: 0, carry: 0 };
  const owed = carry + dt / interval;
  const count = Math.min(Math.floor(owed), room);
  return { count, carry: owed - count };
}
