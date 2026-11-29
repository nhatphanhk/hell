import type { Ticker } from './ticker.ts';

export interface PointerState {
  /** Client pixels, or -1 until the first move. */
  x: number;
  y: number;
  /** Normalized to the viewport, -1 to 1 (0 until the first move). */
  nx: number;
  ny: number;
  /** performance.now() of the latest event of each kind, 0 if none yet. */
  moveAt: number;
  downAt: number;
  keyAt: number;
  wheelAt: number;
  scrollAt: number;
  scrollY: number;
  lowPower: boolean;
}

export interface LocalPointer {
  /** Pixels from the element's top left. */
  x: number;
  y: number;
  /** -1 to 1 across the element. */
  nx: number;
  ny: number;
  inside: boolean;
}

export interface Pointer {
  state: PointerState;
  /** Pointer position relative to `el`; the element's rect is read once per frame. */
  local(el: Element): LocalPointer;
  dispose(): void;
}

/** `navigator.hardwareConcurrency <= 4 || navigator.deviceMemory <= 4` (design 7.7). */
export function detectLowPower(): boolean {
  const nav = navigator as Navigator & { deviceMemory?: number };
  return nav.hardwareConcurrency <= 4 || (nav.deviceMemory ?? Infinity) <= 4;
}

/** One passive listener per event kind feeds the shared state (design 7.7). */
export function createPointer(ticker: Ticker): Pointer {
  const state: PointerState = {
    x: -1, y: -1, nx: 0, ny: 0,
    moveAt: 0, downAt: 0, keyAt: 0, wheelAt: 0, scrollAt: 0,
    scrollY: window.scrollY,
    lowPower: detectLowPower(),
  };
  const move = (e: PointerEvent): void => {
    state.x = e.clientX;
    state.y = e.clientY;
    state.nx = (e.clientX / window.innerWidth) * 2 - 1;
    state.ny = (e.clientY / window.innerHeight) * 2 - 1;
    state.moveAt = performance.now();
  };
  const listeners: [keyof WindowEventMap, EventListener][] = [
    ['pointermove', move as EventListener],
    ['pointerdown', () => (state.downAt = performance.now())],
    ['keydown', () => (state.keyAt = performance.now())],
    ['wheel', () => (state.wheelAt = performance.now())],
    ['scroll', () => {
      state.scrollAt = performance.now();
      state.scrollY = window.scrollY;
    }],
  ];
  for (const [name, fn] of listeners) window.addEventListener(name, fn, { passive: true });

  let frame = 0;
  const rects = new WeakMap<Element, { frame: number; rect: DOMRect }>();
  const stopTick = ticker.add(() => frame++);

  return {
    state,
    local(el) {
      let hit = rects.get(el);
      if (!hit || hit.frame !== frame) {
        hit = { frame, rect: el.getBoundingClientRect() };
        rects.set(el, hit);
      }
      const { rect } = hit;
      const x = state.x - rect.left;
      const y = state.y - rect.top;
      return {
        x,
        y,
        nx: rect.width ? (x / rect.width) * 2 - 1 : 0,
        ny: rect.height ? (y / rect.height) * 2 - 1 : 0,
        inside: x >= 0 && y >= 0 && x <= rect.width && y <= rect.height,
      };
    },
    dispose() {
      stopTick();
      for (const [name, fn] of listeners) window.removeEventListener(name, fn);
    },
  };
}
