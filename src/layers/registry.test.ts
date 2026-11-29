// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { STOPS } from '../config/layers.ts';
import type { LayerId } from '../config/schema.ts';
import { render } from '../ui/render.ts';
import { createRegistry, type RegistryOptions } from './registry.ts';
import { defineLayer, type LayerInstance, type LayerModule } from './types.ts';

const ticks: Array<(dt: number, time: number) => void> = [];
const frame = (): void => ticks.forEach((fn) => fn(0.016, 1));

function fake(id: LayerId, over: Partial<LayerInstance> = {}): { mod: LayerModule; calls: string[] } {
  const calls: string[] = [];
  const mod = defineLayer({
    id,
    mount(ctx) {
      calls.push('mount');
      const root = document.createElement('div');
      root.dataset.layerModule = id;
      ctx.slot.append(root);
      return {
        enter: () => void calls.push('enter'),
        leave: () => void calls.push('leave'),
        update: () => void calls.push('update'),
        destroy: () => void calls.push('destroy'),
        ...over,
      };
    },
  });
  return { mod, calls };
}

const stop = (id: string) => STOPS.find((s) => s.id === id)!;
const slot = (id: string): HTMLElement => document.querySelector(`[data-stop="${id}"] [data-slot="showcase"]`)!;

function make(modules: Record<string, LayerModule>, extra: Partial<RegistryOptions> = {}) {
  const found = Object.fromEntries(Object.entries(modules).map(([k, v]) => [`./${k}/index.ts`, { default: v }]));
  return createRegistry({
    stops: STOPS,
    root: document,
    motion: { mode: () => 'full' },
    pointer: { state: { x: 0, y: 0, nx: 0, ny: 0, moveAt: 0, downAt: 0, keyAt: 0, wheelAt: 0, scrollAt: 0, scrollY: 0, lowPower: false }, local: () => ({ x: 0, y: 0, nx: 0, ny: 0, inside: false }) },
    ticker: { add: (fn) => (ticks.push(fn), () => void ticks.splice(ticks.indexOf(fn), 1)), setScale: () => {}, scale: () => 1 },
    atmosphere: { pulse: () => {} },
    particles: { burst: () => 0 },
    bus: { cue: () => {} },
    scroll: { scrollToStop: async () => {} },
    gate: { ascend: async () => {} },
    announce: () => {},
    modules: found,
    ...extra,
  });
}

beforeEach(() => {
  ticks.length = 0;
  document.body.innerHTML = '<main></main>';
  render(STOPS, document.querySelector('main')!);
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
});

describe('registry', () => {
  it('mounts a module, then calls enter and leave on active-stop changes', () => {
    const { mod, calls } = fake('pride');
    const r = make({ pride: mod });
    expect(slot('pride').dataset.moduleState).toBe('mounted');
    expect(slot('pride').querySelector('[data-layer-module="pride"]')).not.toBeNull();
    r.setActive({ from: null, to: stop('pride') });
    r.setActive({ from: stop('pride'), to: stop('greed') });
    expect(calls).toEqual(['mount', 'enter', 'leave']);
  });

  it('shows the sigil, without console output, for a layer with no module', () => {
    make({});
    expect(slot('lust').dataset.moduleState).toBe('fallback');
    expect(slot('lust').querySelector('[data-test="sigil"]')).not.toBeNull();
    expect(console.error).not.toHaveBeenCalled();
  });

  it('updates only the active stop and its neighbors', () => {
    const mods = Object.fromEntries((['pride', 'greed', 'lust', 'envy'] as const).map((id) => [id, fake(id)]));
    const r = make(Object.fromEntries(Object.entries(mods).map(([k, v]) => [k, v.mod])));
    r.setActive({ from: null, to: stop('greed') });
    frame();
    const updated = Object.entries(mods).filter(([, v]) => v.calls.includes('update')).map(([k]) => k);
    expect(updated).toEqual(['pride', 'greed', 'lust']);
  });

  it('replaces a throwing module with the sigil while the others keep updating', () => {
    const bad = fake('pride', { update: () => { throw new Error('boom'); } });
    const good = fake('greed');
    const r = make({ pride: bad.mod, greed: good.mod });
    r.setActive({ from: null, to: stop('pride') });
    frame();
    frame();
    expect(r.state('pride')).toBe('fallback');
    expect(slot('pride').querySelector('[data-test="sigil"]')).not.toBeNull();
    expect(bad.calls).toContain('destroy');
    expect(console.error).toHaveBeenCalledTimes(1);
    expect(good.calls.filter((c) => c === 'update')).toHaveLength(2);
    expect(slot('greed').querySelector('[data-layer-module="greed"]')).not.toBeNull();
  });

  it('counts a module whose id does not match its folder as missing', () => {
    const { mod, calls } = fake('greed');
    make({ pride: mod });
    expect(calls).toEqual([]);
    expect(slot('pride').dataset.moduleState).toBe('fallback');
    expect(console.error).toHaveBeenCalledTimes(1);
  });

  it('?break=<id> makes that mount fail and leaves the others alone', () => {
    const pride = fake('pride');
    const greed = fake('greed');
    make({ pride: pride.mod, greed: greed.mod }, { breakId: 'pride' });
    expect(slot('pride').querySelector('[data-test="sigil"]')).not.toBeNull();
    expect(slot('greed').dataset.moduleState).toBe('mounted');
  });

  it('remountAll destroys and remounts, then re-enters the active layer', () => {
    const { mod, calls } = fake('pride');
    const r = make({ pride: mod });
    r.setActive({ from: null, to: stop('pride') });
    r.remountAll();
    expect(calls).toEqual(['mount', 'enter', 'destroy', 'mount', 'enter']);
  });
});
