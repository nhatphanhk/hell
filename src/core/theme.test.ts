// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { STOPS } from '../config/layers.ts';
import { createTheme, sectionTokensFor, THEME_TRANSITION, tokensFor } from './theme.ts';

describe('tokensFor', () => {
  it.each(STOPS.map((s) => [s.id, s] as const))('%s matches its config', (_id, s) => {
    const t = tokensFor(s);
    expect(t['--c-bg']).toBe(s.palette.bg);
    expect(t['--c-bg-deep']).toBe(s.palette.bgDeep);
    expect(t['--c-surface']).toBe(s.palette.surface);
    expect(t['--c-ink']).toBe(s.palette.ink);
    expect(t['--c-ink-muted']).toBe(s.palette.inkMuted);
    expect(t['--c-accent']).toBe(s.palette.accent);
    expect(t['--c-accent-alt']).toBe(s.palette.accentAlt);
    expect(t['--v-display-family']).toContain(s.voice.display === 'cinzel' ? 'Cinzel' : 'Cormorant');
    expect(t['--v-display-weight']).toBe(String(s.voice.displayWeight));
    expect(t['--v-display-tracking']).toBe(s.voice.displayTracking);
    expect(t['--v-display-case']).toBe(s.voice.displayCase);
    expect(t['--v-display-style']).toBe(s.voice.displayItalic ? 'italic' : 'normal');
    expect(t['--v-body-weight']).toBe(String(s.voice.bodyWeight));
    expect(t['--v-body-style']).toBe(s.voice.bodyItalic ? 'italic' : 'normal');
  });

  it('renames to section tokens', () => {
    const s = STOPS[1]!;
    const t = sectionTokensFor(s);
    expect(t['--s-bg']).toBe(s.palette.bg);
    expect(t['--s-accent-alt']).toBe(s.palette.accentAlt);
    expect(t['--s-v-display-weight']).toBe(String(s.voice.displayWeight));
    expect(Object.keys(t)).toHaveLength(14);
    expect(Object.keys(t).every((k) => k.startsWith('--s-'))).toBe(true);
  });
});

describe('createTheme', () => {
  it('writes the stop tokens to the root and follows apply()', () => {
    const root = document.createElement('html');
    const theme = createTheme(STOPS[0]!, 'full', root);
    expect(root.style.getPropertyValue('--c-bg')).toBe(STOPS[0]!.palette.bg);
    theme.apply(STOPS[3]!);
    expect(root.style.getPropertyValue('--c-bg')).toBe(STOPS[3]!.palette.bg);
    expect(root.style.getPropertyValue('--v-display-weight')).toBe(String(STOPS[3]!.voice.displayWeight));
  });

  it('transitions the colors over 1.2 s in full motion and not in reduced motion', () => {
    const root = document.createElement('html');
    const theme = createTheme(STOPS[0]!, 'full', root);
    expect(THEME_TRANSITION).toContain('--c-bg 1.2s');
    expect(root.style.transition).toContain('--c-bg 1.2s');
    theme.setMotion('reduced');
    expect(root.style.transition).toBe('none');
    theme.setMotion('full');
    expect(root.style.transition).toContain('--c-accent 1.2s');
  });
});