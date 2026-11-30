import type { AudioEngine } from '../audio/engine.ts';
import type { StopConfig } from '../config/schema.ts';
import { damp, formatDepth, formatTemp, interpolate } from '../core/depth.ts';
import type { Motion } from '../core/motion.ts';
import type { Scroll } from '../core/scroll.ts';
import type { Ticker } from '../core/ticker.ts';

export interface HudOptions {
  stops: readonly StopConfig[];
  scroll: Scroll;
  motion: Motion;
  ticker: Ticker;
  /** The hash is read and written only after this resolves. */
  ready: Promise<void>;
  /** The audio engine, seen through the Sound toggle only. */
  sound: Pick<AudioEngine, 'supported' | 'enable' | 'disable'>;
}

export interface Hud {
  /** Call on every active-stop change. */
  setActive(to: StopConfig, from: StopConfig | null): void;
  /** Updates the decorative horror whisper & dread state on the HUD. */
  setWhisper(text: string, dread: number): void;
  /** Announces `message` through the polite live region now. */
  announce(message: string): void;
  /** The displayed values, for the test API. */
  read(): { name: string; latin: string; depth: number; temperature: number };
}

const ANNOUNCE_DEBOUNCE_MS = 600;
/** Below this distance the damped value snaps, so the display settles exactly. */
const SNAP = 0.05;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/** Text is written only when it changes. */
function setText(node: Element, value: string): void {
  if (node.textContent !== value) node.textContent = value;
}

function announcement(stop: StopConfig): string {
  return stop.order === 0 ? 'Now at the Surface' : `Now entering ${stop.name}, ${stop.latin}`;
}

/** The skip link, the HUD, the layer navigation and the motion toggle (design 10.2). */
export function createHud({ stops, scroll, motion, ticker, ready, sound }: HudOptions): Hud {
  const first = stops[0] as StopConfig;
  const last = stops[stops.length - 1] as StopConfig;
  const dMax = last.depth;
  let active = first;
  let hashLive = false;

  const main = document.querySelector('main') as HTMLElement;
  main.id = 'descent';
  main.tabIndex = -1;

  const skip = el('a', 'skip-link', 'Skip to the descent');
  skip.href = '#descent';

  const header = el('header', 'hud');
  header.dataset.test = 'hud';

  const name = el('span', undefined, first.name);
  name.dataset.test = 'hud-name';
  const latin = el('span', 'hud__latin', first.latin);
  latin.dataset.test = 'hud-latin';
  const nameLine = el('p', 'hud__name');
  nameLine.append(name, ' ', latin);
  const depthEl = el('p', 'hud__depth', formatDepth(first.depth));
  depthEl.dataset.test = 'hud-depth';
  const tempEl = el('p', 'hud__temp', formatTemp(first.temperature));
  tempEl.dataset.test = 'hud-temp';
  const thermoFill = el('span');
  const thermo = el('div', 'hud__thermo');
  thermo.setAttribute('aria-hidden', 'true');
  thermo.append(thermoFill);
  const whisperEl = el('p', 'hud__whisper');
  whisperEl.dataset.test = 'hud-whisper';
  whisperEl.setAttribute('aria-hidden', 'true');
  const readout = el('div', 'hud__readout');
  readout.append(nameLine, depthEl, tempEl, thermo, whisperEl);

  const menu = el('button', 'hud__menu', 'Layers');
  menu.type = 'button';
  menu.setAttribute('aria-expanded', 'false');
  menu.setAttribute('aria-controls', 'hud-stops');
  const list = el('ol');
  list.id = 'hud-stops';
  const links = new Map<string, HTMLAnchorElement>();
  for (const s of stops) {
    const a = el('a');
    a.href = `#${s.id}`;
    a.dataset.stop = s.id;
    const label = el('span', 'hud__label');
    label.append(s.name, ' ', el('span', 'hud__stop-depth', formatDepth(s.depth)));
    a.append(label);
    const li = el('li');
    li.style.setProperty('--pos', String(dMax > 0 ? s.depth / dMax : 0));
    li.append(a);
    list.append(li);
    links.set(s.id, a);
  }
  const marker = el('span', 'hud__marker');
  marker.setAttribute('aria-hidden', 'true');
  const nav = el('nav', 'hud__nav');
  nav.setAttribute('aria-label', 'Layers');
  nav.append(menu, list, marker);

  const toggle = el('button', 'hud__motion', 'Reduce motion');
  toggle.type = 'button';
  toggle.dataset.test = 'motion-toggle';
  toggle.setAttribute('aria-pressed', String(motion.mode() === 'reduced'));
  const controls = el('div', 'hud__controls');
  // Sound is never stored: every visit starts off (criterion 14.1).
  const soundToggle = el('button', 'hud__motion hud__sound', 'Sound');
  soundToggle.type = 'button';
  soundToggle.dataset.test = 'sound-toggle';
  soundToggle.setAttribute('aria-pressed', 'false');
  if (!sound.supported) {
    soundToggle.disabled = true;
    soundToggle.textContent = 'Sound unavailable';
  }
  controls.append(toggle, soundToggle);

  const announcer = el('p', 'visually-hidden');
  announcer.setAttribute('aria-live', 'polite');
  announcer.dataset.test = 'announcer';

  header.append(readout, nav, controls, announcer);
  main.before(skip, header);

  const setMenu = (open: boolean): void => menu.setAttribute('aria-expanded', String(open));
  menu.addEventListener('click', () => setMenu(menu.getAttribute('aria-expanded') !== 'true'));
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || menu.getAttribute('aria-expanded') !== 'true') return;
    setMenu(false);
    menu.focus();
  });
  list.addEventListener('click', (e) => {
    const a = (e.target as Element).closest<HTMLAnchorElement>('a[data-stop]');
    if (!a) return;
    e.preventDefault();
    setMenu(false);
    void scroll.scrollToStop(a.dataset.stop as StopConfig['id']);
  });

  toggle.addEventListener('click', () => motion.setOverride(motion.mode() === 'reduced' ? 'full' : 'reduced'));
  motion.onChange((mode) => toggle.setAttribute('aria-pressed', String(mode === 'reduced')));

  let announceTimer = 0;
  const announce = (message: string): void => {
    window.clearTimeout(announceTimer);
    announcer.textContent = '';
    announcer.textContent = message;
  };

  soundToggle.addEventListener('click', () => {
    if (soundToggle.getAttribute('aria-pressed') === 'true') {
      sound.disable();
      soundToggle.setAttribute('aria-pressed', 'false');
      return;
    }
    // `enable` creates the AudioContext synchronously, inside this click.
    void sound.enable().then((result) => {
      soundToggle.setAttribute('aria-pressed', String(result === 'on'));
      if (result === 'failed') announce('Sound could not start');
    });
  });

  // The displayed values ease toward the interpolated targets.
  const [tMin, tMax] = [first.temperature, last.temperature];
  let depth = first.depth;
  let temperature = first.temperature;
  let shownDepth = formatDepth(depth);
  let shownTemp = formatTemp(temperature);
  let shownMarker = '';
  let shownThermo = '';
  // shortcut: reading points are re-measured every frame (8 cheap lookups); cache them if profiling shows layout cost.
  ticker.add((dt) => {
    const points = stops.map((s) => scroll.readingPoint(s.id));
    const target = interpolate(window.scrollY, points, stops);
    const tau = motion.mode() === 'reduced' ? 0 : active.hud.damping;
    depth = damp(depth, target.depth, tau, dt);
    temperature = damp(temperature, target.temperature, tau, dt);
    if (Math.abs(depth - target.depth) < SNAP) depth = target.depth;
    if (Math.abs(temperature - target.temperature) < SNAP) temperature = target.temperature;

    const d = formatDepth(depth);
    if (d !== shownDepth) setText(depthEl, (shownDepth = d));
    const t = formatTemp(temperature);
    if (t !== shownTemp) setText(tempEl, (shownTemp = t));
    const m = (dMax > 0 ? depth / dMax : 0).toFixed(4);
    if (m !== shownMarker) nav.style.setProperty('--marker', (shownMarker = m));
    const f = (tMax > tMin ? (temperature - tMin) / (tMax - tMin) : 0).toFixed(3);
    if (f !== shownThermo) thermo.style.setProperty('--thermo', (shownThermo = f));
  });

  const writeHash = (id: string): void => {
    if (hashLive && location.hash !== `#${id}`) history.replaceState(null, '', `#${id}`);
  };
  void ready.then(() => {
    hashLive = true;
    writeHash(active.id);
  });

  return {
    setActive(to, from) {
      active = to;
      scroll.setSmoothing(to.scroll.lerp);
      setText(name, to.name);
      setText(latin, to.latin);
      for (const [id, a] of links) {
        if (id === to.id) a.setAttribute('aria-current', 'location');
        else a.removeAttribute('aria-current');
      }
      writeHash(to.id);
      if (from) {
        window.clearTimeout(announceTimer);
        announceTimer = window.setTimeout(() => announce(announcement(to)), ANNOUNCE_DEBOUNCE_MS);
      }
    },
    setWhisper(text, dread) {
      setText(whisperEl, text);
      const level = dread > 0.6 ? 'high' : dread > 0.25 ? 'mid' : 'low';
      if (header.dataset.dread !== level) header.dataset.dread = level;
    },
    announce,
    read: () => ({
      name: name.textContent ?? '',
      latin: latin.textContent ?? '',
      depth: Math.round(depth),
      temperature: Math.round(temperature),
    }),
  };
}
