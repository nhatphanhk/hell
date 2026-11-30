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

function makeEyesSvg(): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', 'haunt-veil__eyes-svg');
  svg.setAttribute('viewBox', '0 0 180 48');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  for (const cx of [48, 132]) {
    const outer = document.createElementNS(SVG_NS, 'path');
    outer.setAttribute('class', 'haunt-eye__sclera');
    outer.setAttribute('d', `M${cx - 28} 24 Q${cx} 4 ${cx + 28} 24 Q${cx} 44 ${cx - 28} 24 Z`);
    const iris = document.createElementNS(SVG_NS, 'circle');
    iris.setAttribute('class', 'haunt-eye__iris');
    iris.setAttribute('cx', String(cx));
    iris.setAttribute('cy', '24');
    iris.setAttribute('r', '9');
    const slit = document.createElementNS(SVG_NS, 'ellipse');
    slit.setAttribute('class', 'haunt-eye__pupil');
    slit.setAttribute('cx', String(cx));
    slit.setAttribute('cy', '24');
    slit.setAttribute('rx', '2.5');
    slit.setAttribute('ry', '8');
    svg.append(outer, iris, slit);
  }
  return svg;
}

function makeTendrilsSvg(): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', 'haunt-veil__tendrils');
  svg.setAttribute('viewBox', '0 0 1000 1000');
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const paths = [
    'M0 0 Q110 70 85 180 Q150 110 230 95 Q120 55 170 0 Z',
    'M1000 0 Q880 85 915 210 Q840 120 755 90 Q870 50 820 0 Z',
    'M0 1000 Q130 905 95 790 Q175 880 260 915 Q135 955 185 1000 Z',
    'M1000 1000 Q865 915 905 785 Q825 885 735 915 Q865 955 810 1000 Z',
    'M480 0 Q500 58 518 0 Z',
    'M470 1000 Q502 932 532 1000 Z',
  ];
  for (const d of paths) {
    const p = document.createElementNS(SVG_NS, 'path');
    p.setAttribute('d', d);
    svg.append(p);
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

  veil.append(makeTendrilsSvg(), eyeWrap, omenEl);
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

    veil.style.setProperty('--haunt-dread', dread.toFixed(3));
    if (Math.abs(dread - lastSentDread) > 0.005 || heartbeat > 0.02) {
      lastSentDread = dread;
      onAtmosphereDread?.(dread, heartbeat);
    }

    const idleMs = activity > 0 ? Math.max(0, now - activity) : clock * 1000;
    if (idleMs > IDLE_APPEAR_MS && !idleApparition && now >= spikeOmenUntil) {
      idleApparition = true;
      omenIdx += 1;
      const corner = omenIdx % 2 === 0 ? 'top-right' : 'bottom-left';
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
