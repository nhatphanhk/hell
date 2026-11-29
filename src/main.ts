import './styles/fonts.css';
import './styles/tokens.css';
import './styles/layers.css';
import './styles/base.css';
import './styles/typography.css';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { STOPS } from './config/layers.ts';
import { validateStops } from './config/validate.ts';
import { createActiveStop } from './core/active-stop.ts';
import { exposeTestApi, parseFlags } from './core/debug.ts';
import { createMotion } from './core/motion.ts';
import { createPointer } from './core/pointer.ts';
import { createScroll } from './core/scroll.ts';
import { createTheme } from './core/theme.ts';
import { createTicker } from './core/ticker.ts';
import { buildLayerShells } from './ui/layer-shell.ts';
import { render } from './ui/render.ts';

gsap.registerPlugin(ScrollTrigger, SplitText);

const stops = validateStops(STOPS);
const flags = parseFlags(location.search);
const motion = createMotion();
const theme = createTheme(stops[0]!, motion.mode());
render(stops);
const ticker = createTicker();
createPointer(ticker);
const scroll = createScroll({ stops, motion, ticker, build: buildLayerShells });
motion.onChange((mode) => {
  theme.setMotion(mode);
  scroll.rebuild();
});
const active = createActiveStop(stops, ({ to }) => theme.apply(to));

const nextFrames = (n: number): Promise<void> =>
  new Promise((resolve) => {
    const step = (left: number): void => void (left ? requestAnimationFrame(() => step(left - 1)) : resolve());
    step(n);
  });

/** Fonts and layout settled, then the initial hash applied (unknown hashes stay at the Gate). */
const ready = (async (): Promise<void> => {
  await document.fonts.ready;
  scroll.refresh();
  const target = stops.find((s) => s.id === location.hash.slice(1));
  if (target) await scroll.scrollToStop(target.id, { instant: true });
  await nextFrames(2);
})();

if (flags.test) {
  exposeTestApi({
    ready,
    async scrollToStop(id, o) {
      await scroll.scrollToStop(id, o);
      await nextFrames(2); // lets the active-stop observer report
    },
    activeStop: () => active.current()?.id ?? stops[0]!.id,
    readingPoint: scroll.readingPoint,
    motion: motion.mode,
  });
}
