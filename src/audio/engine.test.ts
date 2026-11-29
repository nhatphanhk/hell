import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { STOPS } from '../config/layers.ts';
import { createAudioEngine } from './engine.ts';
import { ALL_CUES, CUE_SECONDS, MASTER_GAIN } from './voices.ts';

class FakeParam {
  value = 0;
  ramps: Array<{ kind: string; value: number; at: number }> = [];
  setValueAtTime(v: number): this {
    this.value = v;
    return this;
  }
  linearRampToValueAtTime(value: number, at: number): this {
    this.ramps.push({ kind: 'linear', value, at });
    return this;
  }
  exponentialRampToValueAtTime(value: number, at: number): this {
    this.ramps.push({ kind: 'exp', value, at });
    return this;
  }
  cancelScheduledValues(): this {
    return this;
  }
}

class FakeNode {
  edges: FakeNode[] = [];
  gain = new FakeParam();
  frequency = new FakeParam();
  detune = new FakeParam();
  Q = new FakeParam();
  threshold = new FakeParam();
  knee = new FakeParam();
  ratio = new FakeParam();
  attack = new FakeParam();
  release = new FakeParam();
  curve: Float32Array | null = null;
  oversample = '';
  type = '';
  loop = false;
  buffer: unknown = null;
  constructor(
    public kind: string,
    private ctx: FakeContext,
  ) {
    ctx.nodes.push(this);
  }
  connect(to: FakeNode | FakeParam): void {
    if (to instanceof FakeNode) this.edges.push(to);
  }
  disconnect(): void {
    this.edges = [];
  }
  start(): void {}
  stop(): void {}
}

class FakeContext {
  static count = 0;
  nodes: FakeNode[] = [];
  currentTime = 0;
  sampleRate = 8000;
  state = 'suspended';
  resumeError: Error | null = null;
  destination = new FakeNode('destination', this);
  suspended = 0;
  resumed = 0;
  constructor() {
    FakeContext.count++;
  }
  createGain = () => new FakeNode('gain', this);
  createOscillator = () => new FakeNode('osc', this);
  createBufferSource = () => new FakeNode('buffer', this);
  createBiquadFilter = () => new FakeNode('biquad', this);
  createDynamicsCompressor = () => new FakeNode('limiter', this);
  createWaveShaper = () => new FakeNode('clipper', this);
  createBuffer = (_c: number, length: number) => ({ getChannelData: () => new Float32Array(length) });
  async resume(): Promise<void> {
    this.resumed++;
    if (this.resumeError) throw this.resumeError;
    this.state = 'running';
  }
  async suspend(): Promise<void> {
    this.suspended++;
    this.state = 'suspended';
  }
  /** Every node that reaches the destination, with the kinds seen along each path. */
  reach(from: FakeNode, seen: string[] = []): string[][] {
    if (from === this.destination) return [seen];
    return from.edges.flatMap((n) => this.reach(n, [...seen, from.kind]));
  }
}

let made: FakeContext[] = [];
let visibility: 'visible' | 'hidden' = 'visible';
const doc = new EventTarget() as unknown as Document;
Object.defineProperty(doc, 'visibilityState', { get: () => visibility });

const engine = (supported = true) =>
  createAudioEngine({
    stops: STOPS,
    doc,
    Ctor: () => {
      if (!supported) return null;
      const c = new FakeContext();
      made.push(c);
      return c as unknown as AudioContext;
    },
  });
const ctx = (): FakeContext => made[0] as FakeContext;

beforeEach(() => {
  vi.useFakeTimers();
  made = [];
  visibility = 'visible';
});
afterEach(() => vi.useRealTimers());

describe('audio engine', () => {
  it('makes no AudioContext until enabled, then exactly one', async () => {
    const e = engine();
    e.setStop(STOPS[2]!);
    e.cue('coin');
    expect(made).toHaveLength(0);
    await e.enable();
    await e.enable();
    expect(made).toHaveLength(1);
    expect(e.on).toBe(true);
  });

  it('routes every source through limiter, clipper and master only', async () => {
    const e = engine();
    await e.enable();
    ALL_CUES.forEach((c) => e.cue(c));
    const c = ctx();
    const into = (kind: string) => c.nodes.filter((n) => n.edges.some((t) => t.kind === kind));
    expect(into('destination').map((n) => n.kind)).toEqual(['gain']);
    const master = into('destination')[0]!;
    expect(c.nodes.filter((n) => n.edges.includes(master)).map((n) => n.kind)).toEqual(['clipper']);
    const paths = c.nodes.filter((n) => n.kind === 'osc' || n.kind === 'buffer').flatMap((n) => c.reach(n));
    expect(paths.length).toBeGreaterThan(10);
    for (const p of paths) {
      const tail = p.slice(-3);
      expect(tail).toEqual(['limiter', 'clipper', 'gain']);
    }
  });

  it('clips to [-1, 1] and keeps the master at or below 0.126', async () => {
    const e = engine();
    await e.enable();
    const clipper = ctx().nodes.find((n) => n.kind === 'clipper')!;
    expect(Array.from(clipper.curve!)).toEqual([-1, 1]);
    expect(clipper.oversample).toBe('none');
    const master = ctx().nodes.find((n) => n.edges.includes(ctx().destination))!;
    const levels = [master.gain.value, ...master.gain.ramps.map((r) => r.value)];
    expect(Math.max(...levels)).toBeLessThanOrEqual(0.126);
    expect(MASTER_GAIN).toBeLessThanOrEqual(0.126);
  });

  it('a stop change ramps the old drone down and the new one up over 2 s', async () => {
    const e = engine();
    await e.enable();
    const faders = (): FakeNode[] => ctx().nodes.filter((n) => n.kind === 'gain' && n.edges.some((t) => t.kind === 'gain') && n.gain.ramps.some((r) => r.at === 2));
    const first = faders()[0]!;
    expect(first.gain.ramps).toEqual([{ kind: 'linear', value: 1, at: 2 }]);
    e.setStop(STOPS[3]!);
    const all = faders();
    expect(all).toHaveLength(2);
    expect(first.gain.ramps.at(-1)).toEqual({ kind: 'linear', value: 0, at: 2 });
    expect(all[1]!.gain.ramps).toEqual([{ kind: 'linear', value: 1, at: 2 }]);
    vi.advanceTimersByTime(2200);
    expect(first.edges).toEqual([]);
  });

  it('ignores cues while off, and after turning off', async () => {
    const e = engine();
    await e.enable();
    const before = ctx().nodes.length;
    e.disable();
    e.cue('strike');
    expect(ctx().nodes.length).toBe(before);
    vi.advanceTimersByTime(400);
    expect(ctx().suspended).toBe(1);
  });

  it('suspends when hidden and resumes when visible only if on', async () => {
    const e = engine();
    await e.enable();
    const resumed = ctx().resumed;
    visibility = 'hidden';
    doc.dispatchEvent(new Event('visibilitychange'));
    expect(ctx().suspended).toBe(1);
    visibility = 'visible';
    doc.dispatchEvent(new Event('visibilitychange'));
    expect(ctx().resumed).toBe(resumed + 1);
    e.disable();
    vi.advanceTimersByTime(400);
    const after = ctx().resumed;
    doc.dispatchEvent(new Event('visibilitychange'));
    expect(ctx().resumed).toBe(after);
  });

  it('reports unsupported and failed starts', async () => {
    const none = engine(false);
    expect(await none.enable()).toBe('unsupported');
    const e = engine();
    made = [];
    const failing = createAudioEngine({
      stops: STOPS,
      doc,
      Ctor: () => {
        const c = new FakeContext();
        c.resumeError = new Error('blocked');
        return c as unknown as AudioContext;
      },
    });
    expect(await failing.enable()).toBe('failed');
    expect(failing.on).toBe(false);
    expect(e.on).toBe(false);
  });

  it('every cue lasts between 40 ms and 5 s', () => {
    for (const c of ALL_CUES) {
      expect(CUE_SECONDS[c]).toBeGreaterThanOrEqual(0.04);
      expect(CUE_SECONDS[c]).toBeLessThanOrEqual(5);
    }
  });
});
