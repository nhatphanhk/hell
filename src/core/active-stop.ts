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
  const observer = new IntersectionObserver(
    (entries) => {
      const hit = entries.filter((e) => e.isIntersecting).pop();
      const to = hit && stops.find((s) => s.id === (hit.target as HTMLElement).dataset.stop);
      if (!to || to === current) return;
      const from = current;
      current = to;
      onChange({ from, to });
    },
    { rootMargin: '-50% 0px -50% 0px' },
  );
  for (const s of stops) {
    const node = root.querySelector(`[data-stop="${s.id}"]`);
    if (node) observer.observe(node);
  }
  return { current: () => current, disconnect: () => observer.disconnect() };
}
