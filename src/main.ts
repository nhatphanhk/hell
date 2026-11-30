import './styles/fonts.css';
import './styles/tokens.css';
import './styles/layers.css';
import './styles/base.css';
import './styles/typography.css';
import './styles/hud.css';
import './styles/atmosphere.css';
import './styles/gate.css';
import './styles/haunt.css';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { LAYER_OMENS } from './config/haunting.ts';
import { STOPS } from './config/layers.ts';
import { validateStops } from './config/validate.ts';
import { createActiveStop } from './core/active-stop.ts';
import { exposeTestApi, parseFlags, showFpsOverlay } from './core/debug.ts';
import { createHaunt } from './core/haunt.ts';
import { createAtmosphere } from './gfx/atmosphere.ts';
import { createParticles } from './gfx/particles.ts';
import { createCueBus } from './audio/bus.ts';
import { createAudioEngine } from './audio/engine.ts';
import { createRegistry } from './layers/registry.ts';
import { createMotion } from './core/motion.ts';
import { createPointer } from './core/pointer.ts';
import { createScroll } from './core/scroll.ts';
import { createTheme } from './core/theme.ts';
import { createTicker } from './core/ticker.ts';
import { createGate } from './ui/gate.ts';
import { buildLayerShells } from './ui/layer-shell.ts';
import { createHud } from './ui/hud.ts';
import { render } from './ui/render.ts';

gsap.registerPlugin(ScrollTrigger, SplitText);

const stops = validateStops(STOPS);
const flags = parseFlags(location.search);
const motion = createMotion();
const theme = createTheme(stops[0]!, motion.mode());
const descent = document.querySelector('main') as HTMLElement;
render(stops, descent);
const ticker = createTicker();
const pointer = createPointer(ticker);
// Sections are looked up inside main: the HUD's links also carry data-stop.
const scroll = createScroll({ stops, motion, ticker, build: (s) => buildLayerShells(s, descent) });
const atmosphere = createAtmosphere({ stops, motion, ticker, pointer, scroll, forceFallback: flags.nogl });
const particles = createParticles({ motion, ticker, pointer, initial: stops[0]!.particles });
if (flags.fps) showFpsOverlay(ticker);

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

const engine = createAudioEngine({ stops });
const bus = createCueBus();
bus.setSink(engine.cue);
const hud = createHud({ stops, scroll, motion, ticker, ready, sound: engine });
const haunt = createHaunt({
  stops,
  motion,
  pointer,
  ticker,
  onAtmosphereDread: atmosphere.setDread,
  onWhisper: hud.setWhisper,
  onCue: bus.cue,
});
const gate = createGate({ scroll, motion, root: descent, onReturn: haunt.markEscaped });
// The Gate's own cues: the Descend link and the climb back (design 13).
const climb = (): Promise<void> => {
  bus.cue('ascend');
  return gate.ascend();
};
descent.querySelector('.gate__cta')?.addEventListener('click', () => {
  bus.cue('descend');
  haunt.spike(0.25);
});
const registry = createRegistry({
  stops,
  root: descent,
  motion,
  pointer,
  ticker,
  atmosphere,
  particles,
  bus,
  haunt: {
    spike: haunt.spike,
    omen: (id, i = 0) => {
      const list = LAYER_OMENS[id];
      return list[i % list.length] ?? '';
    },
  },
  scroll,
  gate: { ascend: climb },
  announce: hud.announce,
  breakId: flags.breakId,
});
motion.onChange((mode) => {
  theme.setMotion(mode);
  scroll.rebuild();
  atmosphere.setMotion(mode);
  particles.setMotion(mode);
  gate.setMotion(mode);
  haunt.setMotion(mode);
  registry.remountAll();
});
const active = createActiveStop(stops, ({ from, to }) => {
  registry.setActive({ from, to });
  engine.setStop(to);
  theme.apply(to);
  hud.setActive(to, from);
  haunt.setStop(to);
  atmosphere.setStop(to);
  particles.setKind(to.particles);
}, descent);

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
    hud: hud.read,
    atmosphere: atmosphere.stats,
    particles: particles.stats,
    ascend: climb,
    measureAudioPeak: engine.measureAudioPeak,
  });
}
