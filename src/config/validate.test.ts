import { describe, expect, it } from 'vitest';
import type { StopConfig } from './schema.ts';
import { STOPS } from './layers.ts';
import { ConfigError, validateStops } from './validate.ts';

const clone = (): StopConfig[] => structuredClone(STOPS) as StopConfig[];
const stop = (list: StopConfig[], id: string): StopConfig => list.find((s) => s.id === id) as StopConfig;

function expectError(mutate: (list: StopConfig[]) => void, message: RegExp): void {
  const list = clone();
  mutate(list);
  expect(() => validateStops(list)).toThrow(ConfigError);
  expect(() => validateStops(list)).toThrow(message);
}

describe('validateStops', () => {
  it('accepts the real config', () => {
    expect(validateStops(STOPS)).toBe(STOPS);
    expect(STOPS.map((s) => s.id)).toEqual(['surface', 'pride', 'greed', 'lust', 'envy', 'gluttony', 'wrath', 'sloth']);
  });

  it('rule 1: entry count, unique ids, order', () => {
    expectError((l) => l.pop(), /8/);
    expectError((l) => (stop(l, 'greed').id = 'pride'), /stop "pride": id is not unique/);
    expectError((l) => (stop(l, 'lust').order = 5), /stop "lust": order/);
    expectError((l) => ([l[0], l[1]] = [l[1] as StopConfig, l[0] as StopConfig]), /order/);
  });

  it('rule 2: depth and temperature strictly increase', () => {
    expectError((l) => (stop(l, 'envy').depth = 1998), /stop "envy": depth/);
    expectError((l) => (stop(l, 'wrath').temperature = 555), /stop "wrath": temperature/);
  });

  it('rule 3: strings are non-empty', () => {
    expectError((l) => (stop(l, 'greed').copy.showcase.button = ''), /stop "greed": copy\.showcase\.button is empty/);
    expectError((l) => (stop(l, 'sloth').copy.epigraph.source = ' '), /stop "sloth": copy\.epigraph\.source/);
  });

  it('rule 4: hex colors', () => {
    expectError((l) => (stop(l, 'pride').palette.accent = '#fff' as never), /stop "pride": palette\.accent/);
    expectError((l) => (stop(l, 'lust').particles.colors[0] = 'pink' as never), /stop "lust": particles\.colors\[0\]/);
  });

  it('rule 5: contrast', () => {
    expectError((l) => (stop(l, 'lust').palette.inkMuted = '#2a0716'), /stop "lust": palette\.inkMuted contrast .* below 4\.5 on bg/);
    expectError((l) => (stop(l, 'envy').palette.ink = '#16222b'), /stop "envy": palette\.ink contrast/);
    expectError((l) => (stop(l, 'wrath').palette.accent = '#0d0b0c'), /stop "wrath": palette\.accent contrast .* below 3/);
  });

  it('rule 6: numeric ranges', () => {
    expectError((l) => (stop(l, 'wrath').atmosphere.heat = 1.5), /stop "wrath": atmosphere\.heat/);
    expectError((l) => (stop(l, 'wrath').atmosphere.speed = 2.5), /stop "wrath": atmosphere\.speed/);
  });

  it('rule 6: particles, hud and scroll', () => {
    expectError((l) => (stop(l, 'greed').particles.density = 2), /stop "greed": particles\.density/);
    expectError((l) => (stop(l, 'greed').particles.size = [4, 1]), /stop "greed": particles\.size/);
    expectError((l) => (stop(l, 'sloth').hud.damping = 3), /stop "sloth": hud\.damping/);
    expectError((l) => (stop(l, 'sloth').scroll.lerp = 0), /stop "sloth": scroll\.lerp/);
  });

  it('rule 7: showcase keys', () => {
    expectError((l) => delete stop(l, 'gluttony').copy.showcase.dish5, /stop "gluttony": copy\.showcase is missing key\(s\): dish5/);
    expectError((l) => (stop(l, 'wrath').copy.showcase.extra = 'x'), /stop "wrath": copy\.showcase has unexpected key\(s\): extra/);
  });
});
