export type LayerId = 'pride' | 'greed' | 'lust' | 'envy' | 'gluttony' | 'wrath' | 'sloth';
export type StopId = 'surface' | LayerId;
export type Hex = `#${string}`; // #rrggbb

export interface Palette {
  bg: Hex;
  bgDeep: Hex; // page, deep shadow
  surface: Hex; // cards and panels
  ink: Hex;
  inkMuted: Hex; // text
  accent: Hex; // focus rings, text highlights, UI edges
  accentAlt: Hex; // decoration only: glows, gradients, particles; never text or UI boundaries
}

export interface TypeVoice {
  display: 'cinzel' | 'cormorant';
  displayWeight: number; // Cinzel 400-900, Cormorant 300-700
  displayTracking: string; // CSS letter-spacing, e.g. '0.18em'
  displayCase: 'uppercase' | 'none' | 'lowercase';
  displayItalic: boolean;
  bodyWeight: number; // Cormorant 300-700
  bodyItalic: boolean;
}

export interface AtmosphereParams {
  // all 0-1 except speed (0-2)
  smoke: number;
  heat: number;
  frost: number;
  grain: number;
  vignette: number;
  speed: number;
  pointerGlow: number;
}

export type ParticleKind = 'ember' | 'dust' | 'mote' | 'spore' | 'ash' | 'snow';

export interface ParticleParams {
  kind: ParticleKind;
  density: number; // 0-1, fraction of the device cap
  speed: number; // px per second
  size: [min: number, max: number]; // px
  colors: Hex[];
  direction: 'up' | 'down' | 'drift';
}

export interface DroneParams {
  root: number; // Hz
  detune: number; // cents
  noise: number; // 0-1
  cutoff: number; // Hz
  lfo: number; // Hz
}

export interface Epigraph {
  text: string; // lines separated by ' / '
  source: string; // like 'Inferno V.31-32'
}

export interface StopCopy {
  kicker: string;
  title: string;
  epigraph: Epigraph;
  body: string;
  instruction: string;
  showcase: Record<string, string>; // every visible string a showcase uses
}

export interface StopConfig {
  id: StopId;
  order: number; // 0 for surface, 1-7 for layers
  name: string;
  latin: string;
  depth: number; // meters
  temperature: number; // degrees C
  palette: Palette;
  voice: TypeVoice;
  atmosphere: AtmosphereParams;
  particles: ParticleParams;
  drone: DroneParams;
  hud: { damping: number }; // seconds
  scroll: { lerp: number }; // Lenis lerp
  copy: StopCopy;
}
