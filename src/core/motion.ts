export type MotionMode = 'full' | 'reduced';

/** The override wins; otherwise the OS preference decides (design 7.1). */
export function resolveMotion(osReduced: boolean, override: MotionMode | null): MotionMode {
  return override ?? (osReduced ? 'reduced' : 'full');
}

export interface Motion {
  mode(): MotionMode;
  /** Sets or clears (null) the visit-long override from the HUD toggle. Never stored. */
  setOverride(override: MotionMode | null): void;
  /** Subscribes to mode changes. Returns the unsubscribe function. */
  onChange(fn: (mode: MotionMode) => void): () => void;
}

const QUERY = '(prefers-reduced-motion: reduce)';

/** Tracks the OS setting and the override, writes `<html data-motion>` and notifies subscribers. */
export function createMotion(
  root: HTMLElement = document.documentElement,
  media: MediaQueryList = matchMedia(QUERY),
): Motion {
  let override: MotionMode | null = null;
  let current = resolveMotion(media.matches, override);
  const subscribers = new Set<(mode: MotionMode) => void>();
  root.dataset.motion = current;

  const update = (): void => {
    const next = resolveMotion(media.matches, override);
    if (next === current) return;
    current = next;
    root.dataset.motion = next;
    subscribers.forEach((fn) => fn(next));
  };
  media.addEventListener('change', update);

  return {
    mode: () => current,
    setOverride(next) {
      override = next;
      update();
    },
    onChange(fn) {
      subscribers.add(fn);
      return () => subscribers.delete(fn);
    },
  };
}
