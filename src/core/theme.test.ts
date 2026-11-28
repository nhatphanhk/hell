import { describe, expect, it } from 'vitest';
import { STOPS } from '../config/layers.ts';
import { sectionTokensFor, tokensFor } from './theme.ts';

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
