import { Mesh, Program, Renderer, Triangle } from 'ogl';
import type { StopConfig } from '../config/schema.ts';
import { damp } from '../core/depth.ts';
import { clamp } from '../core/math.ts';
import type { Motion, MotionMode } from '../core/motion.ts';
import type { Pointer } from '../core/pointer.ts';
import type { Scroll } from '../core/scroll.ts';
import type { Ticker } from '../core/ticker.ts';
import { blendAt, blendStops, type AtmosphereValues } from './atmosphere.math.ts';
import fragment from './atmosphere.frag.glsl?raw';
import vertex from './atmosphere.vert.glsl?raw';

export interface AtmosphereOptions {
  stops: readonly StopConfig[];
  motion: Motion;
  ticker: Ticker;
  pointer: Pointer;
  scroll: Scroll;
  /** `?nogl`: use the CSS gradients only. */
  forceFallback: boolean;
}

export interface AtmosphereStats {
  mode: 'webgl' | 'fallback';
  bufferWidth: number;
  bufferHeight: number;
  drawing: boolean;
  frames: number;
}

export interface Atmosphere {
  /** Call on every active-stop change; in reduced motion this draws the one static frame. */
  setStop(stop: StopConfig): void;
  setMotion(mode: MotionMode): void;
  /** Sets the psychological dread and heartbeat pulse (0..1); ignored in reduced motion. */
  setDread(dread: number, heartbeat: number): void;
  /** A local bloom at `x`, `y` (0 to 1, origin top left). Strength is capped at 0.15 and decays. */
  pulse(x: number, y: number, strength: number): void;
  stats(): AtmosphereStats;
}

const RENDER_SCALE = 0.6;
const RESTORE_WINDOW_MS = 2000;
const PULSE_MAX = 0.15;
const PULSE_TAU = 0.5;
const POINTER_TAU = 0.25;

/** The shared WebGL air behind every stop, with a CSS gradient fallback (design 12.1). */
export function createAtmosphere({ stops, motion, ticker, pointer, scroll, forceFallback }: AtmosphereOptions): Atmosphere {
  const canvas = document.createElement('canvas');
  canvas.className = 'atmosphere';
  canvas.setAttribute('aria-hidden', 'true');
  const fallback = document.createElement('div');
  fallback.className = 'atmosphere-fallback';
  fallback.setAttribute('aria-hidden', 'true');
  document.body.prepend(canvas, fallback);

  let mode: 'webgl' | 'fallback' = 'fallback';
  let renderer: Renderer | null = null;
  let program: Program | null = null;
  let mesh: Mesh | null = null;
  let current = stops[0] as StopConfig;
  let time = 0;
  let frames = 0;
  let pulseState = { x: 0.5, y: 0.5, strength: 0 };
  let dreadLevel = 0;
  let heartbeatLevel = 0;
  let px = 0.5;
  let py = 0.5;
  let restoreTimer = 0;

  const show = (next: 'webgl' | 'fallback'): void => {
    mode = next;
    canvas.hidden = next !== 'webgl';
    fallback.hidden = next === 'webgl';
  };

  const mobile = (): boolean => matchMedia('(pointer: coarse)').matches || window.innerWidth < 600;

  /** Creates the renderer and program on the canvas; false when WebGL or the shader is unavailable. */
  function build(): boolean {
    try {
      // Probing first keeps OGL from logging an error when there is no context.
      if (!canvas.getContext('webgl', { alpha: false, antialias: false, depth: false })) return false;
      const octaves = mobile() ? 3 : 4;
      renderer = new Renderer({ canvas, webgl: 1, alpha: false, antialias: false, depth: false });
      const gl = renderer.gl;
      program = new Program(gl, {
        vertex,
        fragment: `#define OCTAVES ${octaves}\n${fragment}`,
        uniforms: {
          uTime: { value: 0 },
          uResolution: { value: [1, 1] },
          uPointer: { value: [0.5, 0.5] },
          uColorDeep: { value: [0, 0, 0] },
          uColorMid: { value: [0, 0, 0] },
          uColorAccent: { value: [0, 0, 0] },
          uSmoke: { value: 0 },
          uHeat: { value: 0 },
          uFrost: { value: 0 },
          uGrain: { value: 0 },
          uVignette: { value: 0 },
          uPointerGlow: { value: 0 },
          uPulse: { value: [0.5, 0.5, 0] },
          uDread: { value: 0 },
          uHeartbeat: { value: 0 },
        },
      });
      if (!gl.getProgramParameter(program.program, gl.LINK_STATUS)) return false;
      mesh = new Mesh(gl, { geometry: new Triangle(gl), program });
      resize();
      return true;
    } catch {
      return false;
    }
  }

  function resize(): void {
    if (!renderer) return;
    const dpr = Math.min(window.devicePixelRatio || 1, mobile() ? 1 : 1.5) * RENDER_SCALE;
    renderer.dpr = dpr;
    renderer.setSize(window.innerWidth, window.innerHeight);
    // CSS scales the small buffer to the viewport.
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    program!.uniforms.uResolution!.value = [canvas.width, canvas.height];
    if (!animated()) draw(valuesAtRest());
  }

  const isWebgl = (): boolean => mode === 'webgl';
  const animated = (): boolean => mode === 'webgl' && motion.mode() === 'full';

  const valuesAtRest = (): AtmosphereValues => blendStops(current, current, 0);

  function draw(v: AtmosphereValues): void {
    if (mode !== 'webgl' || !renderer || !program || !mesh) return;
    const u = program.uniforms;
    u.uTime!.value = time;
    u.uPointer!.value = [px, py];
    u.uColorDeep!.value = v.deep;
    u.uColorMid!.value = v.mid;
    u.uColorAccent!.value = v.accent;
    u.uSmoke!.value = v.smoke;
    u.uHeat!.value = v.heat;
    u.uFrost!.value = v.frost;
    u.uGrain!.value = v.grain;
    u.uVignette!.value = v.vignette;
    u.uPointerGlow!.value = motion.mode() === 'full' ? v.pointerGlow : 0;
    u.uPulse!.value = [pulseState.x, pulseState.y, motion.mode() === 'full' ? pulseState.strength : 0];
    u.uDread!.value = animated() ? dreadLevel : 0;
    u.uHeartbeat!.value = animated() ? heartbeatLevel : 0;
    renderer.render({ scene: mesh });
    frames++;
  }

  ticker.add((dt) => {
    if (!animated() || document.hidden) return;
    const points = stops.map((s) => scroll.readingPoint(s.id));
    const v = blendAt(window.scrollY, points, stops);
    time += dt * v.speed;
    const { state } = pointer;
    if (state.x >= 0) {
      px = damp(px, state.x / window.innerWidth, POINTER_TAU, dt);
      py = damp(py, 1 - state.y / window.innerHeight, POINTER_TAU, dt);
    }
    pulseState.strength = damp(pulseState.strength, 0, PULSE_TAU, dt);
    draw(v);
  });

  const toFallback = (): void => {
    show('fallback');
  };

  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault(); // allows the browser to restore the context
    window.clearTimeout(restoreTimer);
    restoreTimer = window.setTimeout(toFallback, RESTORE_WINDOW_MS);
  });
  canvas.addEventListener('webglcontextrestored', () => {
    window.clearTimeout(restoreTimer);
    if (forceFallback) return;
    show(build() ? 'webgl' : 'fallback');
    if (isWebgl()) draw(animated() ? blendAt(window.scrollY, stops.map((s) => scroll.readingPoint(s.id)), stops) : valuesAtRest());
  });
  window.addEventListener('resize', resize);

  show(!forceFallback && build() ? 'webgl' : 'fallback');
  if (isWebgl()) draw(valuesAtRest());

  return {
    setStop(stop) {
      current = stop;
      if (!animated()) draw(valuesAtRest());
    },
    setMotion() {
      if (!animated()) draw(valuesAtRest());
    },
    setDread(dread, heartbeat) {
      dreadLevel = clamp(dread, 0, 1);
      heartbeatLevel = clamp(heartbeat, 0, 1);
    },
    pulse(x, y, strength) {
      pulseState = { x: clamp(x, 0, 1), y: 1 - clamp(y, 0, 1), strength: clamp(strength, 0, PULSE_MAX) };
    },
    stats: () => ({
      mode,
      bufferWidth: canvas.width,
      bufferHeight: canvas.height,
      drawing: animated() && !document.hidden,
      frames,
    }),
  };
}
