import type { CueName } from '../layers/types.ts';

export interface CueOptions {
  pitch?: number;
  gain?: number;
}
export type CueSink = (name: CueName, o?: CueOptions) => void;

export interface CueBus {
  cue(name: CueName, o?: CueOptions): void;
  /** Attaches the audio engine. Pass null to detach. */
  setSink(sink: CueSink | null): void;
}

/** Layers only talk to the bus. Until a sink attaches, cues are dropped (design 13). */
export function createCueBus(): CueBus {
  let sink: CueSink | null = null;
  return {
    cue(name, o) {
      sink?.(name, o);
    },
    setSink(next) {
      sink = next;
    },
  };
}
