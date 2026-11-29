import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type { StopConfig, StopId } from '../config/schema.ts';
import { ENTRY_END, EXIT_START, HINT_IN, PIN_LENGTH, stageOf } from './choreography.math.ts';

export interface LayerShell {
  /** One trigger per stop: the Gate's exit and each layer's pin. */
  triggers: Map<StopId, ScrollTrigger>;
  /** Kills every trigger, reverts pins and inline styles. */
  destroy(): void;
}

/** A px offset that is re-read on every ScrollTrigger refresh, so it follows the viewport height. */
const vh = (fraction: number) => (): number => fraction * window.innerHeight;

function markStage(section: HTMLElement, progress: number): void {
  const stage = stageOf(progress);
  if (section.dataset.stage !== stage) section.dataset.stage = stage;
}

/** Pinned, scrubbed timeline for one layer (design 8.2). Scrubbing makes every stage reverse on the way up. */
function layerTrigger(section: HTMLElement): ScrollTrigger {
  const pick = (selector: string): HTMLElement => section.querySelector(selector) as HTMLElement;
  const stage = pick('.layer__stage');
  const header = pick('.layer__header');
  const showcase = pick('.layer__showcase');
  const hint = pick('.layer__hint');
  const later = { immediateRender: false };
  const middle = EXIT_START - ENTRY_END;
  const exit = 1 - EXIT_START;

  const tl = gsap.timeline({ defaults: { ease: 'none' } });
  // Entry 0 - 0.2
  tl.fromTo(
    header,
    { y: vh(0.06), opacity: 0, filter: 'blur(8px)' },
    { y: 0, opacity: 1, filter: 'blur(0px)', duration: ENTRY_END },
    0,
  )
    .fromTo(showcase, { scale: 0.94, opacity: 0 }, { scale: 1, opacity: 1, duration: ENTRY_END }, 0)
    .fromTo(hint, { opacity: 0 }, { opacity: 1, duration: ENTRY_END - HINT_IN }, HINT_IN)
    // Middle 0.2 - 0.8: gentle parallax
    .fromTo(header, { y: 0 }, { y: vh(-0.02), duration: middle, ...later }, ENTRY_END)
    .fromTo(showcase, { y: 0 }, { y: vh(0.01), duration: middle, ...later }, ENTRY_END)
    // Exit 0.8 - 1
    .fromTo(
      header,
      { y: vh(-0.02), opacity: 1, filter: 'blur(0px)' },
      { y: vh(-0.06), opacity: 0, filter: 'blur(6px)', duration: exit, ...later },
      EXIT_START,
    )
    .fromTo(hint, { opacity: 1 }, { opacity: 0, y: vh(-0.06), duration: exit, ...later }, EXIT_START)
    .fromTo(showcase, { opacity: 1, scale: 1 }, { opacity: 0, scale: 1.03, duration: exit, ...later }, EXIT_START);

  return ScrollTrigger.create({
    trigger: section,
    pin: stage,
    pinSpacing: true,
    start: 'top top',
    end: `+=${PIN_LENGTH * 100}%`,
    scrub: true,
    animation: tl,
    invalidateOnRefresh: true,
    onUpdate: (self) => markStage(section, self.progress),
    onRefresh: (self) => markStage(section, self.progress),
  });
}

/** The Gate is not pinned: its title grows and fades as Pride rises over it. */
function gateTrigger(section: HTMLElement): ScrollTrigger {
  const title = section.querySelector('.gate__title') as HTMLElement;
  const tl = gsap.timeline({ defaults: { ease: 'none' } }).fromTo(title, { scale: 1, opacity: 1 }, { scale: 1.12, opacity: 0, duration: 1 });
  return ScrollTrigger.create({ trigger: section, start: 'top top', end: 'bottom top', scrub: true, animation: tl });
}

/** Full motion only. Triggers are created in DOM order, which ScrollTrigger needs for pin spacing. */
export function buildLayerShells(stops: readonly StopConfig[], root: ParentNode = document): LayerShell {
  const triggers = new Map<StopId, ScrollTrigger>();
  const ctx = gsap.context(() => {
    for (const stop of stops) {
      const section = root.querySelector<HTMLElement>(`[data-stop="${stop.id}"]`);
      if (section) triggers.set(stop.id, stop.order === 0 ? gateTrigger(section) : layerTrigger(section));
    }
  });
  return {
    triggers,
    destroy() {
      ctx.revert();
      triggers.clear();
      root.querySelectorAll<HTMLElement>('[data-stage]').forEach((el) => delete el.dataset.stage);
    },
  };
}
