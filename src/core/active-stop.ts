import type { StopConfig } from '../config/schema.ts';

export interface StopChange {
  from: StopConfig | null;
  to: StopConfig;
}

/**
 * The active stop is the section crossing the viewport's vertical center (design 3.4).
 * Emits only when the id changes; the first emit has `from: null`.
 */
export function createActiveStop(
  stops: readonly StopConfig[],
  onChange: (change: StopChange) => void,
  root: ParentNode = document,
): { current(): StopConfig | null; disconnect(): void } {
  let current: StopConfig | null = null;
  const entriesList: Array<{ stop: StopConfig; node: HTMLElement }> = [];

  const commit = (to: StopConfig | undefined): void => {
    if (!to || to === current) return;
    const from = current;
    current = to;
    onChange({ from, to });
  };

  const observer = new IntersectionObserver(
    (entries) => {
      const hit = entries.filter((e) => e.isIntersecting).pop();
      const to = hit && stops.find((s) => s.id === (hit.target as HTMLElement).dataset.stop);
      commit(to);
    },
    { rootMargin: '-50% 0px -50% 0px' },
  );

  for (const s of stops) {
    const node = root.querySelector<HTMLElement>(`[data-stop="${s.id}"]`);
    if (node) {
      entriesList.push({ stop: s, node });
      observer.observe(node);
    }
  }

  // Sync promptly on scroll so instant jumps start theme/HUD transitions without waiting on paint.
  const onScroll = (): void => {
    const mid = window.innerHeight * 0.5;
    let hit: StopConfig | undefined;
    for (const item of entriesList) {
      const r = item.node.getBoundingClientRect();
      if (r.top <= mid && r.bottom >= mid) hit = item.stop;
    }
    commit(hit);
  };
  window.addEventListener('scroll', onScroll, { passive: true });

  return {
    current: () => current,
    disconnect() {
      observer.disconnect();
      window.removeEventListener('scroll', onScroll);
    },
  };
}
