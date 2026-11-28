import type { StopConfig, TypeVoice } from '../config/schema.ts';

export type Tokens = Record<string, string>;

const FAMILY: Record<TypeVoice['display'], string> = {
  cinzel: "'Cinzel Variable', 'Cinzel', Georgia, serif",
  cormorant: "'Cormorant Garamond Variable', 'Cormorant Garamond', Georgia, serif",
};

/** Maps a stop's palette and voice to the root custom properties (design 7.6). */
export function tokensFor(stop: StopConfig): Tokens {
  const { palette: p, voice: v } = stop;
  return {
    '--c-bg': p.bg,
    '--c-bg-deep': p.bgDeep,
    '--c-surface': p.surface,
    '--c-ink': p.ink,
    '--c-ink-muted': p.inkMuted,
    '--c-accent': p.accent,
    '--c-accent-alt': p.accentAlt,
    '--v-display-family': FAMILY[v.display],
    '--v-display-weight': String(v.displayWeight),
    '--v-display-tracking': v.displayTracking,
    '--v-display-case': v.displayCase,
    '--v-display-style': v.displayItalic ? 'italic' : 'normal',
    '--v-body-weight': String(v.bodyWeight),
    '--v-body-style': v.bodyItalic ? 'italic' : 'normal',
  };
}

/** The same tokens under the section prefixes: `--c-*` becomes `--s-*`, `--v-*` becomes `--s-v-*`. */
export function sectionTokensFor(stop: StopConfig): Tokens {
  return Object.fromEntries(
    Object.entries(tokensFor(stop)).map(([k, v]) => [k.replace(/^--c-/, '--s-').replace(/^--v-/, '--s-v-'), v]),
  );
}
