import { contrast, isHex } from '../core/color.ts';
import type { StopConfig, StopId } from './schema.ts';

export class ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConfigError';
  }
}

const STOP_IDS: readonly StopId[] = ['surface', 'pride', 'greed', 'lust', 'envy', 'gluttony', 'wrath', 'sloth'];

export const SHOWCASE_KEYS: Record<StopId, readonly string[]> = {
  surface: ['cta', 'scrollCue', 'returnLine', 'returnSource'],
  pride: ['mirrorLabel', 'inscription', 'inscriptionTranslation'],
  greed: ['button', 'hoardUnit', 'collapse'],
  lust: ['pane1', 'pane2', 'pane3'],
  envy: ['card1', 'card2', 'card3', 'card4'],
  gluttony: ['dish1', 'dish2', 'dish3', 'dish4', 'dish5', 'desc1', 'desc2', 'desc3', 'desc4', 'desc5'],
  wrath: ['strike'],
  sloth: ['rest', 'wake', 'ascend', 'lament'],
};

const fail = (id: string, field: string, problem: string): never => {
  throw new ConfigError(`stop "${id}": ${field} ${problem}`);
};

const inRange = (id: string, field: string, v: number, min: number, max: number): void => {
  if (!Number.isFinite(v) || v < min || v > max) fail(id, field, `${v} is outside ${min}-${max}`);
};

function checkStrings(id: string, value: unknown, path: string): void {
  if (typeof value === 'string') {
    if (value.trim() === '') fail(id, path, 'is empty');
  } else if (Array.isArray(value)) {
    value.forEach((v, i) => checkStrings(id, v, `${path}[${i}]`));
  } else if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) checkStrings(id, v, `${path}.${k}`);
  }
}

function checkHexes(id: string, value: unknown, path: string): void {
  if (typeof value === 'string') {
    if (!isHex(value)) fail(id, path, `"${value}" is not a #rrggbb color`);
  } else if (Array.isArray(value)) {
    value.forEach((v, i) => checkHexes(id, v, `${path}[${i}]`));
  } else if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) checkHexes(id, v, `${path}.${k}`);
  }
}

/** Returns `stops` unchanged, or throws a `ConfigError` naming the stop and field. */
export function validateStops(stops: readonly StopConfig[]): readonly StopConfig[] {
  // Rule 1: shape and order.
  if (stops.length !== 8) fail('*', 'stops', `has ${stops.length} entries, expected 8`);
  const seen = new Set<string>();
  stops.forEach((s, i) => {
    if (!STOP_IDS.includes(s.id)) fail(String(s.id), 'id', 'is not a known stop id');
    if (seen.has(s.id)) fail(s.id, 'id', 'is not unique');
    seen.add(s.id);
    if (s.order !== i) fail(s.id, 'order', `is ${s.order}, expected ${i} (the array position)`);
  });
  if (stops[0]?.id !== 'surface') fail(String(stops[0]?.id), 'id', 'must be "surface" at order 0');

  stops.forEach((s, i) => {
    const prev = stops[i - 1];
    // Rule 2: strictly increasing readings.
    if (prev && s.depth <= prev.depth) fail(s.id, 'depth', `${s.depth} does not exceed ${prev.depth}`);
    if (prev && s.temperature <= prev.temperature) {
      fail(s.id, 'temperature', `${s.temperature} does not exceed ${prev.temperature}`);
    }
    // Rules 3 and 4.
    checkStrings(s.id, s.name, 'name');
    checkStrings(s.id, s.latin, 'latin');
    checkStrings(s.id, s.copy, 'copy');
    checkHexes(s.id, s.palette, 'palette');
    checkHexes(s.id, s.particles.colors, 'particles.colors');
    // Rule 5: contrast.
    const { palette: p } = s;
    for (const [name, bg] of [['bg', p.bg], ['surface', p.surface]] as const) {
      for (const ink of ['ink', 'inkMuted'] as const) {
        const ratio = contrast(p[ink], bg);
        if (ratio < 4.5) fail(s.id, `palette.${ink}`, `contrast ${ratio.toFixed(1)} is below 4.5 on ${name}`);
      }
    }
    const accent = contrast(p.accent, p.bg);
    if (accent < 3) fail(s.id, 'palette.accent', `contrast ${accent.toFixed(1)} is below 3 on bg`);
    // Rule 6: ranges.
    const a = s.atmosphere;
    for (const key of ['smoke', 'heat', 'frost', 'grain', 'vignette', 'pointerGlow'] as const) {
      inRange(s.id, `atmosphere.${key}`, a[key], 0, 1);
    }
    inRange(s.id, 'atmosphere.speed', a.speed, 0, 2);
    inRange(s.id, 'particles.density', s.particles.density, 0, 1);
    if (s.particles.size[0] > s.particles.size[1]) fail(s.id, 'particles.size', 'min exceeds max');
    inRange(s.id, 'hud.damping', s.hud.damping, 0, 2);
    inRange(s.id, 'scroll.lerp', s.scroll.lerp, 0.01, 1);
    // Rule 7: showcase keys.
    const have = Object.keys(s.copy.showcase).sort();
    const want = [...SHOWCASE_KEYS[s.id]].sort();
    const missing = want.filter((k) => !have.includes(k));
    const extra = have.filter((k) => !want.includes(k));
    if (missing.length) fail(s.id, 'copy.showcase', `is missing key(s): ${missing.join(', ')}`);
    if (extra.length) fail(s.id, 'copy.showcase', `has unexpected key(s): ${extra.join(', ')}`);
  });

  return stops;
}
