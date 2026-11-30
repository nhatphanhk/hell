import type { DroneParams } from '../config/schema.ts';
import type { CueName } from '../layers/types.ts';

/** -18 dBFS is 0.126; 0.125 is exact in float32, so a rendered peak never rounds above the limit. */
export const MASTER_GAIN = 0.125;
/** No single voice is louder than this before the mix bus. */
export const VOICE_GAIN = 0.3;

export interface Graph {
  /** Voices connect here. */
  mix: GainNode;
  master: GainNode;
}

/** voices -> mix -> limiter -> clipper -> master -> destination (design 13). Works on any BaseAudioContext. */
export function buildGraph(ctx: BaseAudioContext, masterGain = MASTER_GAIN): Graph {
  const mix = ctx.createGain();
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -6;
  limiter.knee.value = 0;
  limiter.ratio.value = 20;
  limiter.attack.value = 0.003;
  limiter.release.value = 0.25;
  // The guarantee: the two-point curve clamps everything to [-1, 1] ahead of the master.
  const clipper = ctx.createWaveShaper();
  clipper.curve = new Float32Array([-1, 1]);
  clipper.oversample = 'none';
  const master = ctx.createGain();
  master.gain.value = masterGain;
  mix.connect(limiter);
  limiter.connect(clipper);
  clipper.connect(master);
  master.connect(ctx.destination);
  return { mix, master };
}

/** White noise made from `rng`; no audio file is loaded. */
export function noiseBuffer(ctx: BaseAudioContext, rng: () => number, seconds = 2): AudioBuffer {
  const buf = ctx.createBuffer(1, Math.max(1, Math.round(ctx.sampleRate * seconds)), ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = rng() * 2 - 1;
  return buf;
}

export interface Drone {
  /** 0 to 1 crossfade level. */
  fader: GainNode;
  /** Stops every source and disconnects the voice. */
  stop(): void;
}

/** Two detuned oscillators, band-passed noise, a lowpass at `cutoff` moved by an LFO of plus or minus 30%. */
export function createDrone(ctx: BaseAudioContext, dest: AudioNode, p: DroneParams, noise: AudioBuffer): Drone {
  const fader = ctx.createGain();
  fader.gain.value = 0;
  const body = ctx.createGain();
  body.gain.value = VOICE_GAIN * 0.8;
  const lowpass = ctx.createBiquadFilter();
  lowpass.type = 'lowpass';
  lowpass.frequency.value = p.cutoff;
  lowpass.Q.value = 0.7;

  const saw = ctx.createOscillator();
  saw.type = 'sawtooth';
  saw.frequency.value = p.root;
  saw.detune.value = -p.detune;
  const tri = ctx.createOscillator();
  tri.type = 'triangle';
  tri.frequency.value = p.root * 1.498;
  tri.detune.value = p.detune;
  const sub = ctx.createOscillator();
  sub.type = 'sine';
  sub.frequency.value = Math.max(24, p.root * 0.5);
  const oscGain = ctx.createGain();
  oscGain.gain.value = 0.48;
  const subGain = ctx.createGain();
  subGain.gain.value = 0.25;
  saw.connect(oscGain);
  tri.connect(oscGain);
  sub.connect(subGain);
  oscGain.connect(lowpass);
  subGain.connect(lowpass);

  const hiss = ctx.createBufferSource();
  hiss.buffer = noise;
  hiss.loop = true;
  const band = ctx.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.value = Math.max(p.cutoff * 0.7, 40);
  band.Q.value = 0.8;
  const hissGain = ctx.createGain();
  hissGain.gain.value = p.noise * 0.8;
  hiss.connect(band);
  band.connect(hissGain);
  hissGain.connect(lowpass);

  const lfo = ctx.createOscillator();
  lfo.frequency.value = p.lfo;
  const lfoDepth = ctx.createGain();
  lfoDepth.gain.value = p.cutoff * 0.3;
  lfo.connect(lfoDepth);
  lfoDepth.connect(lowpass.frequency);

  lowpass.connect(body);
  body.connect(fader);
  fader.connect(dest);
  const sources = [saw, tri, sub, hiss, lfo];
  sources.forEach((s) => s.start());
  return {
    fader,
    stop() {
      for (const s of sources) {
        try {
          s.stop();
        } catch {
          /* already stopped */
        }
      }
      fader.disconnect();
    },
  };
}

export interface CueOptions {
  /** Semitones. */
  pitch?: number;
  /** 0 to 1; clamped. */
  gain?: number;
}

/** Cue lengths in seconds (design 13: each between 40 ms and 5 s). */
export const CUE_SECONDS: Record<CueName, number> = {
  descend: 1.2,
  chime: 1.5,
  coin: 0.25,
  collapse: 1.5,
  glass: 0.6,
  blink: 0.05,
  gulp: 0.3,
  strike: 0.4,
  rest: 2,
  wake: 0.8,
  ascend: 5,
  whisper: 0.9,
  heartbeat: 0.55,
  apparition: 1.1,
};

interface Ctx {
  ctx: BaseAudioContext;
  out: GainNode;
  t: number;
  noise: AudioBuffer;
}

/** A voice envelope: quick attack, exponential decay to silence over `len` seconds. */
function envelope(c: Ctx, peak: number, len: number, attack = 0.008): GainNode {
  const g = c.ctx.createGain();
  const end = c.t + len;
  g.gain.setValueAtTime(0.0001, c.t);
  g.gain.linearRampToValueAtTime(peak, c.t + Math.min(attack, len / 2));
  g.gain.exponentialRampToValueAtTime(0.0001, end);
  g.connect(c.out);
  return g;
}

function tone(c: Ctx, type: OscillatorType, freq: number, len: number, to?: number): OscillatorNode {
  const o = c.ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, c.t);
  if (to !== undefined) o.frequency.exponentialRampToValueAtTime(to, c.t + len);
  o.start(c.t);
  o.stop(c.t + len + 0.02);
  return o;
}

function hissThrough(c: Ctx, type: BiquadFilterType, freq: number, len: number, to?: number): BiquadFilterNode {
  const src = c.ctx.createBufferSource();
  src.buffer = c.noise;
  src.loop = true;
  const f = c.ctx.createBiquadFilter();
  f.type = type;
  f.frequency.setValueAtTime(freq, c.t);
  if (to !== undefined) f.frequency.exponentialRampToValueAtTime(to, c.t + len);
  src.connect(f);
  src.start(c.t);
  src.stop(c.t + len + 0.02);
  return f;
}

/** Plays one cue starting now (or at `when`) into `mix`. Every voice peaks at `VOICE_GAIN * gain` or less. */
export function playCue(ctx: BaseAudioContext, mix: AudioNode, noise: AudioBuffer, name: CueName, o: CueOptions = {}, when = ctx.currentTime): void {
  const out = ctx.createGain();
  out.gain.value = Math.min(Math.max(o.gain ?? 1, 0), 1);
  out.connect(mix);
  const c: Ctx = { ctx, out, t: when, noise };
  const len = CUE_SECONDS[name];
  const k = 2 ** ((o.pitch ?? 0) / 12);
  const v = VOICE_GAIN;

  switch (name) {
    case 'descend': {
      tone(c, 'sine', 70, len, 40).connect(envelope(c, v, len, 0.3));
      hissThrough(c, 'lowpass', 1800, len, 120).connect(envelope(c, v * 0.6, len, 0.2));
      break;
    }
    case 'chime': {
      [1, 2.76, 5.4].forEach((m, i) => tone(c, 'sine', 660 * m * k, len).connect(envelope(c, (v * 0.8) / (i + 1), len / (i + 1))));
      break;
    }
    case 'coin': {
      const f = c.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = 2400 * k;
      f.Q.value = 3;
      f.connect(envelope(c, v, len, 0.003));
      tone(c, 'square', 1200 * k, len).connect(f);
      break;
    }
    case 'collapse': {
      hissThrough(c, 'lowpass', 1100, len, 55).connect(envelope(c, v, len, 0.03));
      tone(c, 'sawtooth', 140, len * 0.7, 34).connect(envelope(c, v * 0.7, len * 0.7, 0.006));
      break;
    }
    case 'glass': {
      [1800, 2700, 2860].forEach((f, i) => tone(c, 'sine', f * k, len).connect(envelope(c, v * (i ? 0.4 : 0.75), len, 0.002)));
      break;
    }
    case 'blink': {
      hissThrough(c, 'bandpass', 3000 * k, len).connect(envelope(c, v * 0.5, len, 0.005));
      break;
    }
    case 'gulp': {
      tone(c, 'sine', 180 * k, len, 48 * k).connect(envelope(c, v, len, 0.01));
      hissThrough(c, 'bandpass', 520 * k, len, 180 * k).connect(envelope(c, v * 0.45, len, 0.01));
      break;
    }
    case 'strike': {
      hissThrough(c, 'lowpass', 4000, len, 300).connect(envelope(c, v * 0.7, len, 0.002));
      tone(c, 'sine', 60, len).connect(envelope(c, v, len, 0.004));
      break;
    }
    case 'rest': {
      hissThrough(c, 'bandpass', 700, len, 250).connect(envelope(c, v * 0.5, len, 0.6));
      break;
    }
    case 'wake': {
      tone(c, 'sine', 330 * k, len, 660 * k).connect(envelope(c, v * 0.7, len, 0.2));
      break;
    }
    case 'ascend': {
      [1, 1.5, 2].forEach((m, i) => tone(c, 'sine', 440 * m * k, len, 880 * m * k).connect(envelope(c, v * 0.4, len, 1 + i * 0.5)));
      hissThrough(c, 'highpass', 1500, len, 5000).connect(envelope(c, v * 0.2, len, 2));
      break;
    }
    case 'whisper': {
      hissThrough(c, 'bandpass', 1900 * k, len, 950 * k).connect(envelope(c, v * 0.55, len, 0.16));
      hissThrough(c, 'bandpass', 3200 * k, len, 1500 * k).connect(envelope(c, v * 0.35, len, 0.22));
      break;
    }
    case 'heartbeat': {
      tone(c, 'sine', 68, 0.18, 36).connect(envelope(c, v, 0.18, 0.01));
      const c2: Ctx = { ...c, t: when + 0.24 };
      tone(c2, 'sine', 62, 0.24, 34).connect(envelope(c2, v * 0.8, 0.24, 0.01));
      break;
    }
    case 'apparition': {
      [415, 587, 1245].forEach((f, i) =>
        tone(c, i === 0 ? 'sawtooth' : 'sine', f * k, len, f * k * 0.94).connect(envelope(c, v * (i === 0 ? 0.3 : 0.45), len, 0.04)),
      );
      hissThrough(c, 'bandpass', 2400, len, 700).connect(envelope(c, v * 0.5, len, 0.05));
      break;
    }
  }
}

export const ALL_CUES = Object.keys(CUE_SECONDS) as CueName[];
