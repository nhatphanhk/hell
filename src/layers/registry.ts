import { gsap } from 'gsap';
import type { CueBus } from '../audio/bus.ts';
import type { LayerId, StopConfig } from '../config/schema.ts';
import type { Motion } from '../core/motion.ts';
import type { Pointer } from '../core/pointer.ts';
import { mulberry32 } from '../core/rng.ts';
import type { Ticker } from '../core/ticker.ts';
import type { Atmosphere } from '../gfx/atmosphere.ts';
import type { Particles } from '../gfx/particles.ts';
import type { Scroll } from '../core/scroll.ts';
import type { Gate } from '../ui/gate.ts';
import { createSigil } from './fallback.ts';
import type { LayerContext, LayerInstance, LayerModule, PointerState } from './types.ts';

type Found = Record<string, { default?: LayerModule }>;

export interface RegistryOptions {
  stops: readonly StopConfig[];
  root: ParentNode;
  motion: Pick<Motion, 'mode'>;
  pointer: Pick<Pointer, 'state' | 'local'>;
  ticker: Pick<Ticker, 'add' | 'setScale' | 'scale'>;
  atmosphere: Pick<Atmosphere, 'pulse'>;
  particles: Pick<Particles, 'burst'>;
  bus: Pick<CueBus, 'cue'>;
  haunt?: { spike(amount: number, omen?: string): void; omen(id: LayerId, index?: number): string };
  scroll: Pick<Scroll, 'scrollToStop'>;
  gate: Pick<Gate, 'ascend'>;
  announce(message: string): void;
  /** `?break=<id>`: that layer's mount throws. */
  breakId?: LayerId | null;
  /** Defaults to the `./*\/index.ts` glob. Tests inject fakes. */
  modules?: Found;
}

export interface Registry {
  /** Call on every active-stop change. */
  setActive(change: { from: StopConfig | null; to: StopConfig }): void;
  /** Destroys and remounts every instance (motion-mode change). */
  remountAll(): void;
  state(id: LayerId): 'mounted' | 'fallback';
  destroy(): void;
}

interface Entry {
  stop: StopConfig;
  section: HTMLElement;
  frame: HTMLElement;
  slot: HTMLElement;
  instance: LayerInstance | null;
  gsapCtx: gsap.Context | null;
  scaled: boolean;
}

const discovered = import.meta.glob<{ default: LayerModule }>('./*/index.ts', { eager: true });

/** The folder name must equal the module id and a configured layer id; otherwise the module counts as missing. */
function index(found: Found, layerIds: readonly string[]): Map<string, LayerModule> {
  const map = new Map<string, LayerModule>();
  for (const [path, mod] of Object.entries(found)) {
    const folder = /^\.\/([^/]+)\/index\.ts$/.exec(path)?.[1];
    const m = mod.default;
    if (folder && m && m.id === folder && layerIds.includes(folder)) map.set(folder, m);
    else console.error(`[layers] ${path} does not export a module whose id matches its folder; treated as missing.`);
  }
  return map;
}

export function createRegistry(o: RegistryOptions): Registry {
  const layers = o.stops.filter((s) => s.order > 0);
  const modules = index(o.modules ?? discovered, layers.map((s) => s.id));
  const entries = new Map<string, Entry>();
  for (const stop of layers) {
    const section = o.root.querySelector<HTMLElement>(`[data-stop="${stop.id}"]`);
    const frame = section?.querySelector<HTMLElement>('.layer__frame');
    const slot = section?.querySelector<HTMLElement>('[data-slot="showcase"]');
    if (section && frame && slot) {
      entries.set(stop.id, { stop, section, frame, slot, instance: null, gsapCtx: null, scaled: false });
    }
  }

  // Pointer type and last tap come from one passive listener each.
  const coarse = matchMedia('(pointer: coarse)');
  let type: PointerState['type'] = coarse.matches ? 'touch' : 'mouse';
  let lastTap: PointerState['lastTap'] = null;
  const kind = (e: PointerEvent): PointerState['type'] => (e.pointerType === 'touch' || e.pointerType === 'pen' ? e.pointerType : 'mouse');
  const onMove = (e: PointerEvent): void => void (type = kind(e));
  const onDown = (e: PointerEvent): void => {
    type = kind(e);
    lastTap = { x: e.clientX, y: e.clientY, t: performance.now() };
  };
  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('pointerdown', onDown, { passive: true });

  const { state } = o.pointer;
  const pointer: PointerState = {
    get x() {
      return state.x;
    },
    get y() {
      return state.y;
    },
    get type() {
      return type;
    },
    get lastTap() {
      return lastTap;
    },
    local: (el) => o.pointer.local(el),
    inside: (el) => o.pointer.local(el).inside,
    idleMs: () => performance.now() - Math.max(state.moveAt, state.downAt, state.keyAt, state.wheelAt, state.scrollAt),
  };
  const device: LayerContext['device'] = {
    get coarse() {
      return coarse.matches;
    },
    get narrow() {
      return window.innerWidth < 600;
    },
    get lowPower() {
      return state.lowPower;
    },
  };

  const buildContext = (e: Entry, gsapCtx: gsap.Context): LayerContext => ({
    config: e.stop,
    section: e.section,
    frame: e.frame,
    slot: e.slot,
    hintId: `${e.stop.id}-hint`,
    pointer,
    motion: { reduced: o.motion.mode() === 'reduced' },
    device,
    atmosphere: {
      pulse: (strength, at) =>
        o.atmosphere.pulse(at ? at.x / window.innerWidth : 0.5, at ? at.y / window.innerHeight : 0.5, strength),
    },
    particles: {
      // shortcut: the particle system takes one color and fixed speed; speed and spread are ignored, upgrade when a layer needs them.
      burst: ({ x, y, count, colors }) => void o.particles.burst(x, y, count, colors?.[0]),
    },
    audio: { cue: (name, opts) => o.bus.cue(name, opts) },
    haunt: o.haunt
      ? {
          spike: o.haunt.spike,
          omen: (index = 0) => o.haunt!.omen(e.stop.id as LayerId, index),
        }
      : undefined,
    time: {
      setScale(scale) {
        e.scaled = scale !== 1;
        o.ticker.setScale(scale);
      },
      get scale() {
        return o.ticker.scale();
      },
    },
    navigation: {
      scrollToStop: (id, opts) => o.scroll.scrollToStop(id, opts),
      ascend: () => o.gate.ascend(),
    },
    announce: o.announce,
    rng: mulberry32(1000 + e.stop.order),
    gsap: gsapCtx,
  });

  /** Destroys the instance, reverts its tweens and empties the slot. Never throws. */
  const teardown = (e: Entry): void => {
    try {
      e.instance?.destroy();
    } catch (err) {
      console.error(`[layers] ${e.stop.id} destroy failed`, err);
    }
    e.instance = null;
    e.gsapCtx?.revert();
    e.gsapCtx = null;
    if (e.scaled) {
      e.scaled = false;
      o.ticker.setScale(1);
    }
    e.slot.replaceChildren();
  };

  const showFallback = (e: Entry): void => {
    e.slot.replaceChildren(createSigil());
    e.slot.dataset.moduleState = 'fallback';
  };

  /** A throw anywhere: log once, clean up, show the sigil, and never call the module again until remount. */
  const fail = (e: Entry, err: unknown): void => {
    console.error(`[layers] ${e.stop.id} failed; showing the sigil.`, err);
    teardown(e);
    showFallback(e);
  };

  const mount = (e: Entry): void => {
    teardown(e);
    const mod = modules.get(e.stop.id);
    if (!mod && o.breakId !== e.stop.id) return showFallback(e);
    try {
      if (o.breakId === e.stop.id) throw new Error(`?break=${e.stop.id}`);
      e.gsapCtx = gsap.context(() => {}, e.slot);
      e.instance = (mod as LayerModule).mount(buildContext(e, e.gsapCtx));
      e.slot.dataset.moduleState = 'mounted';
    } catch (err) {
      fail(e, err);
    }
  };

  const call = (e: Entry, fn: (i: LayerInstance) => void): void => {
    if (!e.instance) return;
    try {
      fn(e.instance);
    } catch (err) {
      fail(e, err);
    }
  };

  let active: StopConfig | null = null;
  const stopTick = o.ticker.add((dt, time) => {
    if (!active) return;
    for (const e of entries.values()) {
      if (Math.abs(e.stop.order - active.order) <= 1) call(e, (i) => i.update(dt, time));
    }
  });

  entries.forEach(mount);

  return {
    setActive({ from, to }) {
      active = to;
      const prev = from && entries.get(from.id);
      if (prev) call(prev, (i) => i.leave());
      const next = entries.get(to.id);
      if (next) call(next, (i) => i.enter());
    },
    remountAll() {
      entries.forEach(mount);
      const e = active && entries.get(active.id);
      if (e) call(e, (i) => i.enter());
    },
    state: (id) => (entries.get(id)?.slot.dataset.moduleState as 'mounted' | 'fallback') ?? 'fallback',
    destroy() {
      stopTick();
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      entries.forEach(teardown);
    },
  };
}
