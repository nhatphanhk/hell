import { GATE_COPY, HUD_WHISPERS, IDLE_TAUNTS, TAB_OMENS } from '../config/haunting.ts';
import type { StopConfig, StopId } from '../config/schema.ts';
import { damp } from './depth.ts';
import { clamp } from './math.ts';
import type { Motion, MotionMode } from './motion.ts';
import type { Pointer } from './pointer.ts';
import type { Ticker } from './ticker.ts';
import type { CueName } from '../layers/types.ts';

export interface HauntOptions {
  stops: readonly StopConfig[];
  motion: Pick<Motion, 'mode'>;
  pointer: Pick<Pointer, 'state'>;
  ticker: Pick<Ticker, 'add'>;
  onAtmosphereDread?: (dread: number, heartbeat: number) => void;
  onWhisper?: (text: string, dread: number) => void;
  onCue?: (name: CueName, o?: { pitch?: number; gain?: number }) => void;
  doc?: Document;
  baseTitle?: string;
}

export interface Haunt {
  setStop(stop: StopConfig): void;
  setMotion(mode: MotionMode): void;
  /** Momentary horror spike (0..1) with an optional peripheral omen. */
  spike(amount: number, omen?: string): void;
  /** Triggered after ascending back from Sloth. */
  markEscaped(): void;
  dread(): number;
  destroy(): void;
}

const SVG_NS = 'http://www.w3.org/2000/svg';
const IDLE_APPEAR_MS = 4500;
const IDLE_TAB_MS = 6500;
const DREAD_TAU = 1.6;
const SPIKE_TAU = 2.4;
const CUE_COOLDOWN_MS = 9000;
const BASE_TITLE = 'Inferno: The Seven Sins';
const CORNERS = ['top-right', 'bottom-left', 'top-left', 'bottom-right'] as const;
/** The follower appears from this dread upward and is fully there at FOLLOW_FULL. */
const FOLLOW_FROM = 0.35;
const FOLLOW_FULL = 0.8;
const FOLLOW_TAU = 0.55;

/** Two eye-shine glints in the dark: no sclera, just what a flashlight would catch. Lids close by scaleY. */
function makeEyesSvg(): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', 'haunt-veil__eyes-svg');
  svg.setAttribute('viewBox', '0 0 180 48');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  for (const [cx, tilt] of [[52, -6], [128, 5]] as const) {
    const g = document.createElementNS(SVG_NS, 'g');
    g.setAttribute('class', 'haunt-eye');
    g.setAttribute('transform', `rotate(${tilt} ${cx} 24)`);
    const halo = document.createElementNS(SVG_NS, 'ellipse');
    halo.setAttribute('class', 'haunt-eye__halo');
    halo.setAttribute('cx', String(cx));
    halo.setAttribute('cy', '24');
    halo.setAttribute('rx', '22');
    halo.setAttribute('ry', '9');
    const shine = document.createElementNS(SVG_NS, 'path');
    shine.setAttribute('class', 'haunt-eye__shine');
    shine.setAttribute('d', `M${cx - 13} 24 Q${cx} 17 ${cx + 13} 24 Q${cx} 29 ${cx - 13} 24 Z`);
    const pupil = document.createElementNS(SVG_NS, 'ellipse');
    pupil.setAttribute('class', 'haunt-eye__pupil');
    pupil.setAttribute('cx', String(cx + 1));
    pupil.setAttribute('cy', '23.5');
    pupil.setAttribute('rx', '1.6');
    pupil.setAttribute('ry', '4.6');
    g.append(halo, shine, pupil);
    svg.append(g);
  }
  return svg;
}

/**
 * Global psychological haunting director (outside `<main>`).
 * Builds dread with depth and idle stillness, reveals peripheral eyes/whispers,
 * and snaps shut the instant input resumes. Strictly inactive in `reduced` motion.
 */
export function createHaunt({
  stops,
  motion,
  pointer,
  ticker,
  onAtmosphereDread,
  onWhisper,
  onCue,
  doc = document,
  baseTitle = BASE_TITLE,
}: HauntOptions): Haunt {
  const maxOrder = Math.max(1, stops.length - 1);
  let activeStop = stops[0] as StopConfig;
  let dread = 0;
  let spikeLevel = 0;
  let clock = 0;
  let idleApparition = false;
  let tabMutated = false;
  let lastCueAt = -Infinity;
  let spikeOmenUntil = 0;
  let escaped = false;
  let omenIdx = 0;

  const veil = doc.createElement('div');
  veil.className = 'haunt-veil';
  veil.dataset.test = 'haunt-veil';
  veil.dataset.state = 'dormant';
  veil.setAttribute('aria-hidden', 'true');

  const eyeWrap = doc.createElement('div');
  eyeWrap.className = 'haunt-veil__eyes';
  eyeWrap.append(makeEyesSvg());

  const omenEl = doc.createElement('p');
  omenEl.className = 'haunt-veil__omen';
  omenEl.dataset.test = 'haunt-omen';

  const shade = doc.createElement('div');
  shade.className = 'haunt-veil__shade';

  // Something that follows the cursor a little too late (fine pointers only, never replaces the cursor).
  const follower = doc.createElement('div');
  follower.className = 'haunt-veil__follower';
  const follow = { x: -1, y: -1, shown: '' };

  veil.append(shade, follower, eyeWrap, omenEl);
  doc.body.append(veil);

  const restoreTitle = (): void => {
    if (!tabMutated) return;
    tabMutated = false;
    doc.title = baseTitle;
  };

  const hideApparition = (): void => {
    if (!idleApparition && veil.dataset.state === 'dormant') return;
    idleApparition = false;
    veil.dataset.state = 'dormant';
    omenEl.textContent = '';
    restoreTitle();
  };

  const pick = (items: readonly string[] | undefined, fallback: string): string => {
    if (!items || items.length === 0) return fallback;
    const item = items[omenIdx % items.length];
    return item ?? fallback;
  };

  const lastActivityAt = (): number => {
    const s = pointer.state;
    return Math.max(s.moveAt, s.downAt, s.keyAt, s.wheelAt, s.scrollAt);
  };

  let prevActivityAt = lastActivityAt();
  let lastSentDread = -1;
  let lastVeilDread = '';
  let lastHudWhisper = '';

  const emitWhisper = (id: StopId, force?: string): void => {
    const text = force ?? (escaped && id === 'surface' ? GATE_COPY.returnTwist : pick(HUD_WHISPERS[id], ''));
    if (text !== lastHudWhisper) {
      lastHudWhisper = text;
      onWhisper?.(text, dread);
    }
  };

  const maybeCue = (name: CueName, nowMs: number): void => {
    if (motion.mode() !== 'full' || doc.hidden) return;
    if (nowMs - lastCueAt < CUE_COOLDOWN_MS) return;
    lastCueAt = nowMs;
    onCue?.(name);
  };

  const stopTick = ticker.add((dt) => {
    if (motion.mode() === 'reduced' || doc.hidden) {
      hideApparition();
      if (lastSentDread !== 0) {
        lastSentDread = 0;
        onAtmosphereDread?.(0, 0);
      }
      return;
    }

    clock += dt;
    const now = performance.now();
    const activity = lastActivityAt();
    if (activity !== prevActivityAt) {
      prevActivityAt = activity;
      if (now >= spikeOmenUntil) hideApparition();
    }

    const baseDread = (activeStop.order / maxOrder) * 0.65 + (escaped ? 0.15 : 0);
    spikeLevel = damp(spikeLevel, 0, SPIKE_TAU, dt);
    dread = damp(dread, clamp(baseDread + spikeLevel, 0, 1), DREAD_TAU, dt);

    // Double-pulse heartbeat modulated by dread (max ~1.1 Hz, well below 3 Hz threshold).
    const phase = (clock * (0.75 + dread * 0.4)) % 1;
    const beat1 = Math.exp(-(((phase - 0.12) * 14) ** 2));
    const beat2 = Math.exp(-(((phase - 0.28) * 16) ** 2)) * 0.7;
    const heartbeat = clamp((beat1 + beat2) * dread, 0, 1);

    const veilDread = dread.toFixed(2);
    if (veilDread !== lastVeilDread) {
      lastVeilDread = veilDread;
      veil.style.setProperty('--haunt-dread', veilDread);
    }
    const s = pointer.state;
    if (s.x >= 0) {
      if (follow.x < 0) {
        follow.x = s.x;
        follow.y = s.y;
      }
      follow.x = damp(follow.x, s.x, FOLLOW_TAU, dt);
      follow.y = damp(follow.y, s.y, FOLLOW_TAU, dt);
      const shown = clamp((dread - FOLLOW_FROM) / (FOLLOW_FULL - FOLLOW_FROM), 0, 1).toFixed(2);
      if (shown !== follow.shown) {
        follow.shown = shown;
        follower.style.opacity = shown;
      }
      if (shown !== '0.00') follower.style.transform = `translate3d(${follow.x.toFixed(1)}px, ${follow.y.toFixed(1)}px, 0)`;
    }

    if (Math.abs(dread - lastSentDread) > 0.005 || heartbeat > 0.02) {
      lastSentDread = dread;
      onAtmosphereDread?.(dread, heartbeat);
    }

    const idleMs = activity > 0 ? Math.max(0, now - activity) : clock * 1000;
    if (idleMs > IDLE_APPEAR_MS && !idleApparition && now >= spikeOmenUntil) {
      idleApparition = true;
      omenIdx += 1;
      const corner = CORNERS[omenIdx % CORNERS.length] ?? 'top-right';
      veil.dataset.corner = corner;
      veil.dataset.state = 'watching';
      omenEl.textContent = pick(IDLE_TAUNTS[activeStop.id], '');
      maybeCue('whisper', now);
    }

    if (idleMs > IDLE_TAB_MS && !tabMutated) {
      const tabText = pick(TAB_OMENS[activeStop.id], baseTitle);
      if (tabText !== doc.title) {
        doc.title = tabText;
        tabMutated = true;
      }
    }

    if (now > spikeOmenUntil && !idleApparition && veil.dataset.state === 'spike') {
      veil.dataset.state = 'dormant';
      omenEl.textContent = '';
    }
  });

  const onVisibility = (): void => {
    if (doc.hidden) hideApparition();
  };
  doc.addEventListener('visibilitychange', onVisibility);

  emitWhisper(activeStop.id);

  return {
    setStop(stop) {
      activeStop = stop;
      omenIdx += 1;
      hideApparition();
      emitWhisper(stop.id);
    },
    setMotion(mode) {
      if (mode === 'reduced') {
        spikeLevel = 0;
        dread = 0;
        hideApparition();
        veil.style.setProperty('--haunt-dread', '0');
        onAtmosphereDread?.(0, 0);
      } else {
        emitWhisper(activeStop.id);
      }
    },
    spike(amount, omen) {
      if (motion.mode() === 'reduced') return;
      spikeLevel = clamp(spikeLevel + amount, 0, 0.85);
      dread = clamp(dread + amount * 0.6, 0, 1);
      if (omen) {
        spikeOmenUntil = performance.now() + 2400;
        veil.dataset.corner = 'center';
        veil.dataset.state = 'spike';
        omenEl.textContent = omen;
        onWhisper?.(omen, dread);
      }
      if (amount >= 0.35) maybeCue('heartbeat', performance.now());
    },
    markEscaped() {
      escaped = true;
      if (activeStop.id === 'surface') emitWhisper('surface', GATE_COPY.returnTwist);
    },
    dread: () => dread,
    destroy() {
      stopTick();
      doc.removeEventListener('visibilitychange', onVisibility);
      restoreTitle();
      veil.remove();
    },
  };
}
