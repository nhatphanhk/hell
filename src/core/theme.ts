import type { StopConfig, TypeVoice } from '../config/schema.ts';
import type { MotionMode } from './motion.ts';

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

export const COLOR_TOKENS = [
  '--c-bg',
  '--c-bg-deep',
  '--c-surface',
  '--c-ink',
  '--c-ink-muted',
  '--c-accent',
  '--c-accent-alt',
] as const;

/** The 1.2 s glide between stops (criterion 5.2). */
export const THEME_TRANSITION = COLOR_TOKENS.map((t) => `${t} 1.2s ease-in-out`).join(', ');

export interface Theme {
  apply(stop: StopConfig): void;
  setMotion(mode: MotionMode): void;
}

/**
 * Registers the color tokens as `<color>` so they can transition. Without
 * `CSS.registerProperty` the colors still switch, just without the glide.
 */
export function registerColorTokens(initial: StopConfig): void {
  if (typeof CSS === 'undefined' || !('registerProperty' in CSS)) return;
  const tokens = tokensFor(initial);
  for (const name of COLOR_TOKENS) {
    try {
      CSS.registerProperty({ name, syntax: '<color>', inherits: true, initialValue: tokens[name] as string });
    } catch {
      // Already registered (hot reload); keep the first definition.
    }
  }
}

/** Writes the active stop's tokens to the root (design 7.6). Reduced motion turns the transition off. */
export function createTheme(initial: StopConfig, mode: MotionMode, root: HTMLElement = document.documentElement): Theme {
  registerColorTokens(initial);
  const theme: Theme = {
    apply(stop) {
      for (const [name, value] of Object.entries(tokensFor(stop))) root.style.setProperty(name, value);
    },
    setMotion(next) {
      root.style.transition = next === 'reduced' ? 'none' : THEME_TRANSITION;
    },
  };
  theme.apply(initial);
  theme.setMotion(mode);
  return theme;
}
