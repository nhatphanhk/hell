import type { StopConfig } from '../config/schema.ts';
import { mulberry32 } from '../core/rng.ts';
import type { CueName } from '../layers/types.ts';
import { ALL_CUES, buildGraph, createDrone, type Drone, type Graph, MASTER_GAIN, noiseBuffer, playCue, type CueOptions } from './voices.ts';

export interface AudioEngine {
  /** False when the browser has no Web Audio API. */
  readonly supported: boolean;
  readonly on: boolean;
  /** Call it synchronously from the toggle's click handler (autoplay policy). */
  enable(): Promise<'on' | 'failed' | 'unsupported'>;
  disable(): void;
  /** Call on every active-stop change. */
  setStop(stop: StopConfig): void;
  /** The cue bus sink; ignored while off. */
  cue(name: CueName, o?: CueOptions): void;
  /** Worst-case offline render of the same graph; the linear peak. */
  measureAudioPeak(seconds?: number): Promise<number>;
}

export interface EngineOptions {
  stops: readonly StopConfig[];
  /** Tests inject a fake constructor. */
  Ctor?: () => AudioContext | null;
  doc?: Document;
}

const FADE_S = 2;
const OFF_RAMP_S = 0.3;
const SAMPLE_RATE = 44100;

const defaultCtor = (): AudioContext | null => {
  const w = globalThis as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
  const C = w.AudioContext ?? w.webkitAudioContext;
  return C ? new C() : null;
};
const hasApi = (): boolean => {
  const w = globalThis as unknown as { AudioContext?: unknown; webkitAudioContext?: unknown };
  return Boolean(w.AudioContext ?? w.webkitAudioContext);
};

/** The audio engine (design 13). No AudioContext exists until `enable()` runs. */
export function createAudioEngine({ stops, Ctor, doc = document }: EngineOptions): AudioEngine {
  const make = Ctor ?? defaultCtor;
  const rng = mulberry32(1616);
  let ctx: AudioContext | null = null;
  let graph: Graph | null = null;
  let noise: AudioBuffer | null = null;
  let on = false;
  let stop: StopConfig = stops[0] as StopConfig;
  let current: { id: string; drone: Drone } | null = null;
  let offTimer: ReturnType<typeof setTimeout> | undefined;

  const startDrone = (): void => {
    if (!ctx || !graph || !noise || current?.id === stop.id) return;
    const t = ctx.currentTime;
    const next = { id: stop.id, drone: createDrone(ctx, graph.mix, stop.drone, noise) };
    next.drone.fader.gain.setValueAtTime(0, t);
    next.drone.fader.gain.linearRampToValueAtTime(1, t + FADE_S);
    const old = current;
    current = next;
    if (old) {
      const g = old.drone.fader.gain;
      g.cancelScheduledValues(t);
      g.setValueAtTime(g.value, t);
      g.linearRampToValueAtTime(0, t + FADE_S);
      setTimeout(() => old.drone.stop(), FADE_S * 1000 + 100);
    }
  };

  const hide = (): void => {
    if (ctx && doc.visibilityState === 'hidden') void ctx.suspend().catch(() => {});
    else if (ctx && on) void ctx.resume().catch(() => {});
  };
  doc.addEventListener('visibilitychange', hide);

  return {
    get supported() {
      return Ctor ? true : hasApi();
    },
    get on() {
      return on;
    },
    async enable() {
      if (on) return 'on';
      clearTimeout(offTimer);
      if (!ctx) {
        ctx = make();
        if (!ctx) return 'unsupported';
        graph = buildGraph(ctx, 0);
        noise = noiseBuffer(ctx, rng);
      }
      const { master } = graph as Graph;
      try {
        await ctx.resume();
      } catch {
        return 'failed';
      }
      const t = ctx.currentTime;
      master.gain.cancelScheduledValues(t);
      master.gain.setValueAtTime(master.gain.value, t);
      master.gain.linearRampToValueAtTime(MASTER_GAIN, t + OFF_RAMP_S);
      on = true;
      startDrone();
      return 'on';
    },
    disable() {
      if (!on || !ctx || !graph) return;
      on = false;
      const t = ctx.currentTime;
      graph.master.gain.cancelScheduledValues(t);
      graph.master.gain.setValueAtTime(graph.master.gain.value, t);
      graph.master.gain.linearRampToValueAtTime(0, t + OFF_RAMP_S);
      const c = ctx;
      offTimer = setTimeout(() => {
        if (!on) void c.suspend().catch(() => {});
      }, OFF_RAMP_S * 1000 + 50);
    },
    setStop(next) {
      stop = next;
      if (on) startDrone();
    },
    cue(name, o) {
      if (!on || !ctx || !graph || !noise) return;
      playCue(ctx, graph.mix, noise, name, o);
    },
    async measureAudioPeak(seconds = 6) {
      const ctor = (globalThis as unknown as { OfflineAudioContext?: typeof OfflineAudioContext }).OfflineAudioContext;
      if (!ctor) return 0;
      const off = new ctor(1, Math.round(SAMPLE_RATE * seconds), SAMPLE_RATE);
      const g = buildGraph(off);
      const hiss = noiseBuffer(off, mulberry32(7));
      // Two drones mid-crossfade (both at full level), then every cue at once at maximum pitch and gain.
      const pair = [stops[stops.length - 1], stops[stops.length - 2]].filter((s): s is StopConfig => !!s);
      for (const s of pair) createDrone(off, g.mix, s.drone, hiss).fader.gain.value = 1;
      for (const name of ALL_CUES) playCue(off, g.mix, hiss, name, { pitch: 24, gain: 1 }, 0);
      const data = (await off.startRendering()).getChannelData(0);
      let peak = 0;
      for (const x of data) peak = Math.max(peak, Math.abs(x));
      return peak;
    },
  };
}
