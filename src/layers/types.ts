import type { gsap } from 'gsap';
import type { LayerId, StopConfig, StopId } from '../config/schema.ts';

export type CueName =
  | 'descend'
  | 'chime'
  | 'coin'
  | 'collapse'
  | 'glass'
  | 'blink'
  | 'gulp'
  | 'strike'
  | 'rest'
  | 'wake'
  | 'ascend'
  | 'whisper'
  | 'heartbeat'
  | 'apparition';

export interface PointerState {
  /** Viewport px, last known. */
  readonly x: number;
  readonly y: number;
  readonly type: 'mouse' | 'pen' | 'touch';
  readonly lastTap: { x: number; y: number; t: number } | null;
  /** `nx` and `ny` run -1..1 from the element's center. */
  local(el: Element): { x: number; y: number; nx: number; ny: number };
  inside(el: Element): boolean;
  /** Milliseconds since the last input of any kind. */
  idleMs(): number;
}

export interface BurstOptions {
  x: number;
  y: number;
  /** Clamped to the free pool. */
  count: number;
  colors?: string[];
  /** px/s */
  speed?: number;
  /** radians */
  spread?: number;
}

export interface LayerContext {
  /** This layer's entry. */
  config: StopConfig;
  /** `<section data-stop=id>` */
  section: HTMLElement;
  /** `.layer__frame`: the only element a module may shake. */
  frame: HTMLElement;
  /** The showcase slot; the module renders here. */
  slot: HTMLElement;
  /** Id of the instruction line. */
  hintId: string;
  pointer: PointerState;
  /** Fixed for the life of this instance. */
  motion: { readonly reduced: boolean };
  /** Live. */
  device: { readonly coarse: boolean; readonly narrow: boolean; readonly lowPower: boolean };
  /** strength is at most 0.15. */
  atmosphere: { pulse(strength: number, at?: { x: number; y: number }): void };
  particles: { burst(o: BurstOptions): void };
  /** pitch in semitones. */
  audio: { cue(name: CueName, o?: { pitch?: number; gain?: number }): void };
  /** Escalates the global psychological haunting veil & shader dread (no-op in reduced motion). */
  haunt?: { spike(amount: number, omen?: string): void; omen(index?: number): string };
  time: { setScale(scale: number): void; readonly scale: number };
  navigation: {
    /** Focuses the heading. */
    scrollToStop(id: StopId, o?: { duration?: number }): Promise<void>;
    /** The 5 s climb to the Gate. */
    ascend(): Promise<void>;
  };
  /** Polite live region. */
  announce(message: string): void;
  /** Seeded per layer, 0..1. */
  rng: () => number;
  /** Tweens made inside are reverted on destroy. */
  gsap: gsap.Context;
}

export interface LayerInstance {
  /** This layer became the active stop. */
  enter(): void;
  /** It stopped being the active stop. */
  leave(): void;
  /** Per frame while active or a neighbor. */
  update(dt: number, time: number): void;
  /** Remove listeners and DOM; `ctx.gsap` is reverted for you. */
  destroy(): void;
}

export interface LayerModule {
  id: LayerId;
  mount(ctx: LayerContext): LayerInstance;
}

export const defineLayer = (m: LayerModule): LayerModule => m;
