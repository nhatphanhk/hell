import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type { StopConfig, StopId } from '../config/schema.ts';
import { ENTRY_END, easeInOutCubic, jumpDuration } from '../ui/choreography.math.ts';
import type { LayerShell } from '../ui/layer-shell.ts';
import { clamp } from './math.ts';
import type { Motion } from './motion.ts';
import type { Ticker } from './ticker.ts';

export interface ScrollOptions {
  stops: readonly StopConfig[];
  motion: Motion;
  ticker: Ticker;
  /** Creates the pins and stage timelines (full motion only). */
  build(stops: readonly StopConfig[]): LayerShell;
}

export interface Scroll {
  /** Scrolls to the stop's reading point, then focuses its heading. */
  scrollToStop(id: StopId, o?: { duration?: number; instant?: boolean }): Promise<void>;
  /** Scroll position where the stop's header is fully revealed: pinStart + 0.2 of the pin in full motion, the section top otherwise. */
  readingPoint(id: StopId): number;
  setSmoothing(lerp: number): void;
  /** Recreates Lenis and every trigger for the current motion mode and restores the position. */
  rebuild(): void;
  /** Re-measures after layout changes such as fonts loading. */
  refresh(): void;
}

interface Range {
  id: StopId;
  start: number;
  end: number;
}
/** A place in the descent: a stop and how far through its range the page is. */
interface Anchor {
  id: StopId;
  progress: number;
}

const RESIZE_SETTLE_MS = 150;

export function createScroll({ stops, motion, ticker, build }: ScrollOptions): Scroll {
  const orderOf = new Map(stops.map((s) => [s.id, s.order]));
  let lenis: Lenis | null = null;
  let shell: LayerShell | null = null;
  let stopTick: (() => void) | null = null;
  let releaseJump: (() => void) | null = null;
  let lerp = stops[0]?.scroll.lerp ?? 0.1;

  ScrollTrigger.config({
    ignoreMobileResize: true,
    // Resize is handled below so the active stop survives it.
    autoRefreshEvents: 'visibilitychange,DOMContentLoaded,load',
  });
  // Pins change the page height; Lenis would otherwise clamp jumps to its stale limit for 250 ms.
  ScrollTrigger.addEventListener('refresh', () => lenis?.resize());

  const sectionTop = (id: StopId): number => {
    const el = document.getElementById(id);
    return el ? el.getBoundingClientRect().top + window.scrollY : 0;
  };

  const ranges = (): Range[] =>
    stops.map((s) => {
      const st = shell?.triggers.get(s.id);
      if (st) return { id: s.id, start: st.start, end: st.end };
      const start = sectionTop(s.id);
      return { id: s.id, start, end: start + (document.getElementById(s.id)?.offsetHeight ?? 0) };
    });

  const anchorAt = (y: number, rs: Range[]): Anchor => {
    const r = [...rs].reverse().find((x) => y >= x.start - 0.5) ?? (rs[0] as Range);
    return { id: r.id, progress: clamp((y - r.start) / Math.max(1, r.end - r.start), 0, 1) };
  };

  const yOf = (a: Anchor, rs: Range[]): number => {
    const r = rs.find((x) => x.id === a.id) ?? (rs[0] as Range);
    return r.start + a.progress * (r.end - r.start);
  };

  /** Jumps without animation. */
  const jump = (y: number): void => {
    if (lenis) lenis.scrollTo(y, { immediate: true, force: true });
    else window.scrollTo({ top: y, behavior: 'instant' });
  };

  const readingPoint = (id: StopId): number => {
    if (orderOf.get(id) === 0) return 0;
    const st = shell?.triggers.get(id);
    return st ? st.start + ENTRY_END * (st.end - st.start) : sectionTop(id);
  };

  function teardown(): void {
    releaseJump?.();
    releaseJump = null;
    shell?.destroy();
    shell = null;
    stopTick?.();
    stopTick = null;
    lenis?.destroy();
    lenis = null;
  }

  function setup(): void {
    if (motion.mode() !== 'full') return;
    try {
      lenis = new Lenis({ lerp, smoothWheel: true, syncTouch: false, autoRaf: false });
      lenis.on('scroll', ScrollTrigger.update);
      const instance = lenis;
      stopTick = ticker.add((_dt, time) => instance.raf(time * 1000));
      shell = build(stops);
      ScrollTrigger.refresh();
    } catch (error) {
      // Design 17: native scroll and no pinning; everything else keeps full motion.
      console.error('Scroll setup failed; falling back to native scroll.', error);
      teardown();
    }
  }

  let snapshot = ranges();
  let lastY = window.scrollY;
  let lastWidth = window.innerWidth;
  let resizing = false;
  let resizeAnchor: Anchor | null = null;
  let resizeTimer = 0;

  const place = (a: Anchor): void => {
    snapshot = ranges();
    const y = yOf(a, snapshot);
    jump(y);
    lastY = y;
  };

  // Lazy anchor: scroll only stores a number, ranges are measured on build and refresh.
  window.addEventListener(
    'scroll',
    () => {
      if (!resizing) lastY = window.scrollY;
    },
    { passive: true },
  );

  window.addEventListener('resize', () => {
    // A touch toolbar changes height only; stages use svh and do not need a refresh.
    if (!resizing && window.innerWidth === lastWidth && ScrollTrigger.isTouch) return;
    if (!resizing) {
      resizing = true;
      resizeAnchor = anchorAt(lastY, snapshot);
    }
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      lastWidth = window.innerWidth;
      if (shell) ScrollTrigger.refresh();
      if (resizeAnchor) place(resizeAnchor);
      resizing = false;
      resizeAnchor = null;
    }, RESIZE_SETTLE_MS);
  });

  setup();
  snapshot = ranges();

  return {
    readingPoint,

    setSmoothing(next) {
      lerp = next;
      if (lenis) lenis.options.lerp = next;
    },

    rebuild() {
      const anchor = anchorAt(window.scrollY, ranges());
      teardown();
      setup();
      place(anchor);
    },

    refresh() {
      if (shell) ScrollTrigger.refresh();
      snapshot = ranges();
    },

    async scrollToStop(id, { duration, instant = false } = {}) {
      if (!orderOf.has(id)) return;
      const target = Math.round(readingPoint(id));
      const here = anchorAt(window.scrollY, ranges()).id;
      const seconds = duration ?? jumpDuration(Math.abs((orderOf.get(id) ?? 0) - (orderOf.get(here) ?? 0)));
      const current = lenis;
      if (current && !instant && seconds > 0 && Math.abs(target - window.scrollY) > 1) {
        await new Promise<void>((resolve) => {
          releaseJump = resolve;
          current.scrollTo(target, {
            duration: seconds,
            easing: easeInOutCubic,
            lock: true,
            onComplete: () => resolve(),
          });
        });
        releaseJump = null;
      } else {
        jump(target);
      }
      lastY = window.scrollY;
      document.getElementById(`${id}-title`)?.focus({ preventScroll: true });
    },
  };
}
