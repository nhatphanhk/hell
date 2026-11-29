import type { LayerId, StopId } from '../config/schema.ts';

const LAYER_IDS: readonly string[] = ['pride', 'greed', 'lust', 'envy', 'gluttony', 'wrath', 'sloth'] satisfies LayerId[];

export interface DebugFlags {
  /** `?debug=fps`: show the frame-rate overlay. */
  fps: boolean;
  /** `?debug=test`: expose `window.__inferno`. */
  test: boolean;
  /** `?nogl`: force the CSS gradient atmosphere. */
  nogl: boolean;
  /** `?break=<id>`: force that layer module to throw on mount. */
  breakId: LayerId | null;
}

/** Parses `?debug=fps,test&nogl&break=pride`. Unknown values are ignored. */
export function parseFlags(search: string): DebugFlags {
  const params = new URLSearchParams(search);
  const debug = (params.get('debug') ?? '').split(',').map((s) => s.trim());
  const id = params.get('break');
  return {
    fps: debug.includes('fps'),
    test: debug.includes('test'),
    nogl: params.has('nogl'),
    breakId: id !== null && LAYER_IDS.includes(id) ? (id as LayerId) : null,
  };
}

/** The Playwright test surface (design 7.8). Members added by later tasks are optional until they land. */
export interface InfernoTestApi {
  ready: Promise<void>;
  scrollToStop(id: StopId, o?: { instant?: boolean; duration?: number }): Promise<void>;
  activeStop(): StopId;
  readingPoint(id: StopId): number;
  motion(): 'full' | 'reduced';
  hud?(): { name: string; latin: string; depth: number; temperature: number };
  atmosphere?(): {
    mode: 'webgl' | 'fallback';
    bufferWidth: number;
    bufferHeight: number;
    drawing: boolean;
    frames: number;
  };
  particles?(): { live: number; cap: number };
  ascend?(): Promise<void>;
  measureAudioPeak?(seconds?: number): Promise<number>;
}

declare global {
  interface Window {
    __inferno?: InfernoTestApi;
  }
}

export function exposeTestApi(api: InfernoTestApi): void {
  window.__inferno = api;
}

const WINDOW_S = 10;

/** Current frame rate and the average over the last 10 s, from per-frame durations in seconds (design 7.8). */
export function createFpsMeter(): { sample(dt: number): void; read(): { fps: number; average: number } } {
  const frames: number[] = [];
  let span = 0;
  let last = 0;
  return {
    sample(dt) {
      if (!(dt > 0)) return;
      last = dt;
      frames.push(dt);
      span += dt;
      while (span > WINDOW_S && frames.length > 1) span -= frames.shift() as number;
    },
    read: () => ({ fps: last > 0 ? 1 / last : 0, average: span > 0 ? frames.length / span : 0 }),
  };
}

/** A fixed, aria-hidden overlay updated 4 times per second (criterion 18.7). */
export function showFpsOverlay(ticker: { add(fn: () => void): unknown }): void {
  const node = document.createElement('div');
  node.className = 'fps-overlay';
  node.dataset.test = 'fps-overlay';
  node.setAttribute('aria-hidden', 'true');
  node.textContent = '-- fps';
  document.body.append(node);
  const meter = createFpsMeter();
  let lastFrame = performance.now();
  let lastWrite = 0;
  ticker.add(() => {
    const now = performance.now();
    meter.sample((now - lastFrame) / 1000);
    lastFrame = now;
    if (now - lastWrite < 250) return;
    lastWrite = now;
    const { fps, average } = meter.read();
    node.textContent = `${Math.round(fps)} fps, 10 s avg ${average.toFixed(1)}`;
  });
}
