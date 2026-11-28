import type { StopConfig } from './schema.ts';

export const SURFACE: StopConfig = {
  id: 'surface',
  order: 0,
  name: 'Surface',
  latin: 'Superficies',
  depth: 0,
  temperature: 18,
  palette: {
    bg: '#0b0a0a',
    bgDeep: '#050404',
    surface: '#1a1716',
    ink: '#efe6dc',
    inkMuted: '#a39890',
    accent: '#e25822',
    accentAlt: '#ffcf7a',
  },
  voice: {
    display: 'cinzel',
    displayWeight: 700,
    displayTracking: '0.18em',
    displayCase: 'uppercase',
    displayItalic: false,
    bodyWeight: 400,
    bodyItalic: true,
  },
  atmosphere: { smoke: 0.8, heat: 0.2, frost: 0, grain: 0.35, vignette: 0.7, speed: 0.6, pointerGlow: 0.2 },
  particles: { kind: 'ember', density: 0.6, speed: 40, size: [1, 3], colors: ['#ff8a3d', '#ffcf7a'], direction: 'up' },
  drone: { root: 55, detune: 7, noise: 0.25, cutoff: 600, lfo: 0.05 },
  hud: { damping: 0.15 },
  scroll: { lerp: 0.1 },
  copy: {
    kicker: 'The Seven Sins Descent',
    title: 'Inferno UI',
    epigraph: { text: 'All hope abandon, ye who enter in!', source: 'Inferno III.9' },
    body: 'Seven layers lie beneath you, each hotter than the last.',
    instruction:
      'Scroll to descend, or press Begin Descent. Use the Layers navigation to jump anywhere.',
    showcase: {
      cta: 'Begin Descent',
      scrollCue: 'Scroll to descend',
      returnLine: 'Thence we came forth to rebehold the stars.',
      returnSource: 'Inferno XXXIV.139',
    },
  },
};
