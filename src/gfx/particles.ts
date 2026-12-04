import type { ParticleKind, ParticleParams } from '../config/schema.ts';
import { clamp } from '../core/math.ts';
import type { Motion, MotionMode } from '../core/motion.ts';
import type { Pointer } from '../core/pointer.ts';
import { mulberry32 } from '../core/rng.ts';
import type { Ticker } from '../core/ticker.ts';
import { burstCount, capFor, spawnInterval, spawnsDue, targetLive } from './particles.math.ts';

export interface ParticlesOptions {
  motion: Motion;
  ticker: Ticker;
  pointer: Pointer;
  initial: ParticleParams;
  seed?: number;
}

export interface Particles {
  /** Call on every active-stop change. Live particles of another stop fade out quickly; new ones use the new kind. */
  setKind(params: ParticleParams): void;
  setMotion(mode: MotionMode): void;
  /** Radial sparks from `x`, `y` (client pixels). Takes only free slots; returns how many it spawned. */
  burst(x: number, y: number, count: number, color?: string): number;
  stats(): { live: number; cap: number };
}

/** Per-kind motion: sideways sway (fraction of speed), sway rate (rad/s), flicker depth and additive drawing. */
const KINDS: Record<ParticleKind, { sway: number; rate: number; flicker: number; additive: boolean }> = {
  ember: { sway: 0.35, rate: 2.2, flicker: 0.5, additive: true },
  dust: { sway: 0.2, rate: 0.7, flicker: 0.6, additive: false },
  mote: { sway: 0.3, rate: 0.5, flicker: 0, additive: false },
  spore: { sway: 1.2, rate: 0.9, flicker: 0, additive: false },
  ash: { sway: 0.5, rate: 1.4, flicker: 0, additive: false },
  snow: { sway: 0.4, rate: 0.8, flicker: 0, additive: false },
};

const MAX_DPR = 1.5;
const GRAVITY = 160; // px/s^2 on sparks
const BURST_SPEED: [number, number] = [90, 260];
const BURST_LIFE: [number, number] = [0.5, 1];
const FALLBACK_COLOR = '#ffcf7a';
/** How long a previous stop's particles take to fade out after the active stop changes. */
const RETIRE_SECONDS = 0.8;

interface Particle {
  alive: boolean;
  spark: boolean;
  kind: ParticleKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
  phase: number;
  color: string;
  /** Seconds left before a retired particle vanishes; Infinity while it belongs to the active stop. */
  retire: number;
}

/** The ember, dust and spark layer above the air and below the content (design 12.2). */
export function createParticles({ motion, ticker, pointer, initial, seed = 1313 }: ParticlesOptions): Particles {
  const rand = mulberry32(seed);
  const between = (min: number, max: number): number => min + (max - min) * rand();

  const canvas = document.createElement('canvas');
  canvas.className = 'particles';
  canvas.setAttribute('aria-hidden', 'true');
  // Between the atmosphere (1) and the layers (10); particles never take the pointer.
  canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:5;pointer-events:none';
  document.body.prepend(canvas);
  const ctx = canvas.getContext('2d');

  const mobile = (): boolean => matchMedia('(pointer: coarse)').matches || window.innerWidth < 600;
  const cap = capFor({ mobile: mobile(), lowPower: pointer.state.lowPower });
  const pool: Particle[] = Array.from({ length: cap }, () => ({
    alive: false, spark: false, kind: 'ember', x: 0, y: 0, vx: 0, vy: 0, age: 0, life: 1, size: 1, phase: 0, color: '', retire: Infinity,
  }));

  let params = initial;
  let carry = 0;
  let live = 0;
  let width = 1;
  let height = 1;
  let dpr = 1;

  function resize(): void {
    dpr = Math.min(window.devicePixelRatio || 1, mobile() ? 1 : MAX_DPR);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.max(1, Math.round(width * dpr));
    canvas.height = Math.max(1, Math.round(height * dpr));
    if (motion.mode() === 'reduced') drawStill();
  }

  const lifeFor = (): number => clamp(height / Math.max(params.speed, 1), 3, 14);
  const free = (): number => cap - live;
  const target = (): number => targetLive(cap, params.density);

  function take(): Particle | null {
    const p = pool.find((q) => !q.alive);
    if (!p) return null;
    p.alive = true;
    live++;
    return p;
  }

  /** `at` is how far through its life a new particle starts: 0 for a spawn, random for the first fill. */
  function spawn(at: number): void {
    const p = take();
    if (!p) return;
    const { direction, speed, size, colors } = params;
    p.spark = false;
    p.retire = Infinity;
    p.kind = params.kind;
    p.life = lifeFor() * between(0.6, 1);
    p.age = p.life * at;
    p.size = between(size[0], size[1]);
    p.phase = between(0, Math.PI * 2);
    p.color = colors[Math.floor(rand() * colors.length)] ?? FALLBACK_COLOR;
    const v = speed * between(0.6, 1.2);
    p.vx = between(-0.15, 0.15) * speed;
    p.vy = direction === 'up' ? -v : direction === 'down' ? v : between(-0.2, 0.2) * speed;
    p.x = between(0, width);
    p.y = direction === 'up' ? height + 8 : direction === 'down' ? -8 : between(0, height);
    // A particle that starts mid-life is already part-way along its path.
    if (at > 0) {
      p.x += p.vx * p.age;
      p.y = direction === 'drift' ? p.y : clamp(p.y + p.vy * p.age, -8, height + 8);
    }
  }

  function fill(): void {
    for (const p of pool) p.alive = false;
    live = 0;
    for (let i = 0; i < target(); i++) spawn(rand());
  }

  function step(dt: number): void {
    const due = spawnsDue(carry, dt, spawnInterval(target(), lifeFor()), Math.min(free(), target() - live));
    carry = due.carry;
    for (let i = 0; i < due.count; i++) spawn(0);
    for (const p of pool) {
      if (!p.alive) continue;
      p.age += dt;
      if (p.retire !== Infinity) p.retire -= dt;
      if (p.age >= p.life || p.retire <= 0) {
        p.alive = false;
        live--;
        continue;
      }
      if (p.spark) {
        p.vy += GRAVITY * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        continue;
      }
      const k = KINDS[p.kind];
      p.x += (p.vx + Math.sin(p.age * k.rate + p.phase) * params.speed * k.sway) * dt;
      p.y += p.vy * dt;
    }
  }

  function draw(time: number): void {
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    let additive = false;
    for (const p of pool) {
      if (!p.alive) continue;
      const k = KINDS[p.kind];
      const t = p.age / p.life;
      let alpha = Math.sin(Math.PI * t); // fades in and out over its life
      if (p.spark) alpha = 1 - t;
      if (p.retire !== Infinity) alpha *= clamp(p.retire / RETIRE_SECONDS, 0, 1);
      else if (k.flicker) alpha *= 1 - k.flicker * (0.5 + 0.5 * Math.sin(time * 9 + p.phase));
      const wantAdditive = p.spark || k.additive;
      if (wantAdditive !== additive) {
        additive = wantAdditive;
        ctx.globalCompositeOperation = additive ? 'lighter' : 'source-over';
      }
      ctx.globalAlpha = clamp(alpha, 0, 1);
      ctx.fillStyle = p.color;
      ctx.strokeStyle = p.color;
      if (p.spark || p.kind === 'ember') {
        const speed = Math.hypot(p.vx, p.vy) || 1;
        const len = p.spark ? Math.min(14, p.size * 4.5) : p.size * 3.2;
        const dx = (p.vx / speed) * len;
        const dy = (p.vy / speed) * len;
        ctx.lineWidth = Math.max(1, p.size * 0.85);
        ctx.beginPath();
        ctx.moveTo(p.x - dx, p.y - dy);
        ctx.lineTo(p.x + dx * 0.4, p.y + dy * 0.4);
        ctx.stroke();
      } else if (p.kind === 'ash') {
        const s = p.size * 1.3;
        const a = p.phase + p.age * 1.4;
        const c = Math.cos(a);
        const sn = Math.sin(a);
        ctx.beginPath();
        ctx.moveTo(p.x + c * s, p.y + sn * s);
        ctx.lineTo(p.x - sn * s * 0.7, p.y + c * s * 0.5);
        ctx.lineTo(p.x - c * s * 0.9, p.y - sn * s * 0.8);
        ctx.closePath();
        ctx.fill();
      } else if (p.kind === 'snow') {
        const s = p.size * 1.4;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - s);
        ctx.lineTo(p.x + s * 0.55, p.y);
        ctx.lineTo(p.x, p.y + s);
        ctx.lineTo(p.x - s * 0.55, p.y);
        ctx.closePath();
        ctx.fill();
      } else if (p.kind === 'spore') {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = clamp(alpha * 0.3, 0, 1);
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 2.4, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }

  /** Reduced motion: one still field per stop, mid-life, never moving. */
  function drawStill(): void {
    fill();
    draw(0);
  }

  let clock = 0;
  ticker.add((dt) => {
    if (motion.mode() !== 'full' || document.hidden) return;
    clock += dt;
    step(dt);
    draw(clock);
  });

  window.addEventListener('resize', resize);
  resize();
  if (motion.mode() === 'reduced') drawStill();
  else fill();

  return {
    setKind(next) {
      params = next;
      // The previous stop's particles fade out within RETIRE_SECONDS, so no stray colors cross into the next layer.
      for (const p of pool) {
        if (p.alive && !p.spark && p.retire === Infinity && (p.kind !== next.kind || !(next.colors as readonly string[]).includes(p.color))) {
          p.retire = RETIRE_SECONDS;
        }
      }
      if (motion.mode() === 'reduced') drawStill();
    },
    setMotion(mode) {
      if (mode === 'reduced') drawStill();
      else {
        fill();
        draw(clock);
      }
    },
    burst(x, y, count, color) {
      if (motion.mode() !== 'full') return 0;
      const n = burstCount(count, free());
      for (let i = 0; i < n; i++) {
        const p = take();
        if (!p) break;
        const angle = between(0, Math.PI * 2);
        const speed = between(BURST_SPEED[0], BURST_SPEED[1]);
        p.spark = true;
        p.retire = Infinity;
        p.kind = 'ember';
        p.x = x;
        p.y = y;
        p.vx = Math.cos(angle) * speed;
        p.vy = Math.sin(angle) * speed;
        p.age = 0;
        p.life = between(BURST_LIFE[0], BURST_LIFE[1]);
        p.size = between(1, 2.5);
        p.phase = 0;
        p.color = color ?? params.colors[0] ?? FALLBACK_COLOR;
      }
      return n;
    },
    stats: () => ({ live, cap }),
  };
}
