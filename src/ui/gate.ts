import { gsap } from 'gsap';
import { SplitText } from 'gsap/SplitText';
import type { Motion, MotionMode } from '../core/motion.ts';
import type { Scroll } from '../core/scroll.ts';

export interface Gate {
  /** Sloth's way out: a 5 s climb to the Gate, then the return line and focus on the heading (criterion 13.7). */
  ascend(): Promise<void>;
  setMotion(mode: MotionMode): void;
}

export interface GateOptions {
  scroll: Scroll;
  motion: Motion;
  root?: ParentNode;
  onReturn?: () => void;
}

const ASCEND_SECONDS = 5;
const CUE_HIDE_FRACTION = 0.1;
const FLICKER_STEP = 0.34; // seconds; one change per step is at most 3 a second
const FLICKER_IN = 1.2;

/** The title screen behavior: flicker-in title, CTA, scroll cue and the way back (design 10.1). */
export function createGate({ scroll, motion, root = document, onReturn }: GateOptions): Gate {
  const section = root.querySelector<HTMLElement>('.gate');
  const title = section?.querySelector<HTMLElement>('.gate__title');
  const cta = section?.querySelector<HTMLElement>('.gate__cta');
  const cue = section?.querySelector<HTMLElement>('.gate__cue');
  const returnLine = section?.querySelector<HTMLElement>('.gate__return');
  const twist = section?.querySelector<HTMLElement>('.gate__twist');
  if (!section || !title || !cta || !cue || !returnLine) throw new Error('The Gate markup is missing.');

  const descend = (e: Event): void => {
    e.preventDefault();
    void scroll.scrollToStop('pride');
  };
  cta.addEventListener('click', descend);
  cta.addEventListener('keydown', (e) => {
    if (e.key === ' ') descend(e); // Enter already clicks a link
  });

  const syncCue = (): void => {
    cue.dataset.visible = String(window.scrollY < window.innerHeight * CUE_HIDE_FRACTION);
  };
  window.addEventListener('scroll', syncCue, { passive: true });
  window.addEventListener('resize', syncCue);
  syncCue();

  let split: SplitText | null = null;
  let flicker: gsap.core.Timeline | null = null;
  const visible = new IntersectionObserver(([entry]) => flicker?.paused(!entry?.isIntersecting));
  visible.observe(section);

  function clearTitle(): void {
    flicker?.kill();
    flicker = null;
    split?.revert();
    split = null;
  }

  /** Characters sharpen out of a blur with a random delay (opacity never drops below 0.6, which keeps the text readable and axe-clean), then keep varying between 0.6 and 1 at 3 changes a second at most. */
  function flickerTitle(): void {
    clearTitle();
    split = SplitText.create(title as HTMLElement, { type: 'words,chars' });
    const tl = gsap.timeline();
    for (const char of split.chars) {
      const rnd = (): number => gsap.utils.random(0.6, 1);
      tl.fromTo(char, { opacity: 0.6, filter: 'blur(8px)' }, { opacity: rnd, filter: 'blur(0px)', duration: 0.3, ease: 'power1.out' }, gsap.utils.random(0, FLICKER_IN - 0.3))
        .to(char, { opacity: rnd, duration: 0.01, ease: 'none', repeat: -1, repeatDelay: FLICKER_STEP - 0.01, repeatRefresh: true }, FLICKER_IN + gsap.utils.random(0, FLICKER_STEP));
    }
    flicker = tl;
  }

  function setMotion(mode: MotionMode): void {
    if (mode === 'full') flickerTitle();
    else clearTitle();
  }
  setMotion(motion.mode());

  let twistTimer = 0;
  return {
    async ascend() {
      await scroll.scrollToStop('surface', { duration: ASCEND_SECONDS });
      returnLine.hidden = false;
      title.focus({ preventScroll: true });
      section.dataset.escaped = 'true';
      onReturn?.();
      if (twist) {
        window.clearTimeout(twistTimer);
        if (motion.mode() === 'reduced') {
          twist.hidden = false;
        } else {
          twistTimer = window.setTimeout(() => {
            twist.hidden = false;
          }, 1100);
        }
      }
    },
    setMotion,
  };
}
