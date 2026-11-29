import type { LayerId, StopId } from '../config/schema.ts';

const LAYER_IDS: readonly string[] = ['pride', 'greed', 'lust', 'envy', 'gluttony', 'wrath', 'sloth'] satisfies LayerId[];

export interface DebugFlags {
  /** `?debug=test`: expose `window.__inferno`. */
  test: boolean;
  /** `?break=<id>`: force that layer module to throw on mount. */
  breakId: LayerId | null;
}

/** Parses `?debug=fps,test&break=pride`. Unknown values are ignored. Later tasks add `fps` and `nogl`. */
export function parseFlags(search: string): DebugFlags {
  const params = new URLSearchParams(search);
  const debug = (params.get('debug') ?? '').split(',').map((s) => s.trim());
  const id = params.get('break');
  return {
    test: debug.includes('test'),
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
