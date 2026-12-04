import { gsap } from 'gsap';
import { damp } from '../../core/depth.ts';
import { clamp } from '../../core/math.ts';
import { defineLayer, type LayerContext, type LayerInstance } from '../types.ts';
import './lust.css';
import { BREATH_PERIOD_S, bendFor, FOLLOW, followFactor, IDLE_ORBIT_MS, orbit } from './lust.math.ts';

const SVG_NS = 'http://www.w3.org/2000/svg';

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls: string): HTMLElementTagNameMap[K] => {
  const node = document.createElement(tag);
  node.className = cls;
  return node;
};

const svgEl = <K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string>): SVGElementTagNameMap[K] => {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  return node;
};

function buildHandprint(index: number): SVGSVGElement {
  const svg = svgEl('svg', { class: 'pane__haunt', viewBox: '0 0 120 140', 'aria-hidden': 'true', focusable: 'false' });
  svg.dataset.test = `lust-hand-${index}`;
  // Crimson capillary veins + ghostly handprint pressed inside the glass.
  for (const d of [
    'M4 18 Q36 32 54 58 Q70 84 116 108',
    'M114 14 Q86 44 64 70 Q42 96 14 128',
  ]) {
    svg.append(svgEl('path', { class: 'pane__vein', d }));
  }
  const palm = svgEl('ellipse', { class: 'pane__hand', cx: '60', cy: '90', rx: '18', ry: '22' });
  svg.append(palm);
  for (const [x1, y1, x2, y2] of [
    [43, 74, 34, 42],
    [52, 68, 49, 28],
    [61, 67, 62, 24],
    [71, 70, 77, 34],
    [77, 94, 94, 78],
  ] as const) {
    svg.append(
      svgEl('line', {
        class: 'pane__finger',
        x1: String(x1),
        y1: String(y1),
        x2: String(x2),
        y2: String(y2),
      }),
    );
  }
  return svg;
}

/** Ring size px and per-frame follow factor at 60 fps. */
const RINGS = [
  { px: 120, follow: FOLLOW[0] },
  { px: 220, follow: FOLLOW[1] },
  { px: 340, follow: FOLLOW[2] },
];
const BEND_TAU = 0.12;
const CUE_GAP_MS = 600;
/** Per pane: two 8-value border-radius shapes to yoyo between, a 6-9 s duration and a phase. */
const PANE_SHAPES = [
  { from: '60% 40% 30% 70% / 60% 30% 70% 40%', to: '30% 60% 70% 40% / 50% 60% 30% 60%', secs: 6, phase: 0 },
  { from: '40% 60% 60% 40% / 70% 40% 60% 30%', to: '70% 30% 40% 60% / 40% 60% 40% 60%', secs: 7.5, phase: 0.35 },
  { from: '50% 50% 30% 70% / 30% 60% 40% 70%', to: '35% 65% 60% 40% / 65% 35% 55% 45%', secs: 9, phase: 0.7 },
];

function mount(ctx: LayerContext): LayerInstance {
  const copy = ctx.config.copy.showcase;
  const reduced = ctx.motion.reduced;

  const root = el('div', 'lust');
  root.dataset.layerModule = 'lust';
  // Reduced motion centers the rings in CSS; the page allows no inline transforms there.
  root.classList.toggle('lust--still', reduced);

  const aura = el('div', 'aura');
  aura.setAttribute('aria-hidden', 'true');
  const rings = RINGS.map((r, i) => {
    const node = el('div', 'aura__ring');
    node.dataset.test = `ring-${i}`;
    node.style.setProperty('--size', `${r.px}px`);
    aura.append(node);
    return { ...r, node, x: 0, y: 0 };
  });

  const panesEl = el('div', 'panes');
  const labels = [copy.pane1, copy.pane2, copy.pane3];
  const whisperText = ctx.haunt?.omen(0) ?? 'COME CLOSER';
  const panes = PANE_SHAPES.map((shape, i) => {
    const text = labels[i] ?? `Pane ${i + 1}`;
    const node = el('div', 'pane');
    node.tabIndex = 0;
    node.setAttribute('role', 'group');
    node.setAttribute('aria-label', text);
    node.setAttribute('aria-describedby', ctx.hintId);
    node.dataset.test = `pane-${i}`;
    node.dataset.bend = '0';
    node.dataset.pulse = 'false';
    const label = el('span', 'pane__label');
    label.textContent = text;
    const whisper = el('span', 'pane__whisper');
    whisper.setAttribute('aria-hidden', 'true');
    whisper.textContent = whisperText;
    node.append(buildHandprint(i), label, whisper);
    panesEl.append(node);
    return { node, shape, x: 0, y: 0, skew: 0, press: 0, dwell: 0, shownPress: '', shownBend: '' };
  });

  root.append(aura, panesEl);
  ctx.slot.append(root);

  const supportsBlur = CSS.supports('backdrop-filter', 'blur(1px)');
  const flatCheck = (): void => {
    root.classList.toggle('lust--flat', !supportsBlur || ctx.device.lowPower);
  };
  flatCheck();

  let ready = false;
  let active = false;
  let target = { x: 0, y: 0 };
  let tapSeen = 0;
  let focusAt = -Infinity;
  let lastCue = -Infinity;
  let lastBeat = -Infinity;
  let focusedPane: (typeof panes)[number] | null = null;

  const onFocusIn = (e: FocusEvent): void => {
    const hit = panes.find((q) => q.node === e.target);
    if (!hit) return;
    focusedPane = hit;
    focusAt = performance.now();
    const r = root.getBoundingClientRect();
    const p = hit.node.getBoundingClientRect();
    // Aim at the pane's rest center, not where the bend has pushed it.
    target = { x: p.left + p.width / 2 - r.left - hit.x, y: p.top + p.height / 2 - r.top - hit.y };
    if (focusAt - lastCue >= CUE_GAP_MS) {
      lastCue = focusAt;
      ctx.audio.cue('glass');
    }
  };
  const onFocusOut = (): void => {
    focusedPane = null;
  };
  root.addEventListener('focusin', onFocusIn);
  root.addEventListener('focusout', onFocusOut);

  // Morph: each pane yoyos between two shapes on its own length and phase.
  const tweens: gsap.core.Tween[] = [];
  if (!reduced) {
    ctx.gsap.add(() => {
      for (const p of panes) {
        p.node.style.borderRadius = p.shape.from;
        const tw = gsap.to(p.node, { borderRadius: p.shape.to, duration: p.shape.secs, ease: 'sine.inOut', repeat: -1, yoyo: true });
        tw.progress(p.shape.phase);
        tw.pause();
        tweens.push(tw);
      }
    });
  }

  return {
    enter() {
      active = true;
      tweens.forEach((t) => t.resume());
    },
    leave() {
      active = false;
      tweens.forEach((t) => t.pause());
    },
    update(dt, time) {
      const w = root.offsetWidth;
      const h = root.offsetHeight;
      if (!w || !h) return;
      flatCheck();
      const cx = w / 2;
      const cy = h / 2;

      if (reduced) return;

      const now = performance.now();
      const touch = ctx.device.coarse || ctx.pointer.type !== 'mouse';
      if (!ready) {
        target = { x: cx, y: cy };
        for (const r of rings) {
          r.x = cx;
          r.y = cy;
        }
        ready = true;
      }

      const rect = root.getBoundingClientRect();
      const tap = ctx.pointer.lastTap;
      if (tap && tap.t !== tapSeen) {
        tapSeen = tap.t;
        const x = tap.x - rect.left;
        const y = tap.y - rect.top;
        if (x >= 0 && y >= 0 && x <= w && y <= h) {
          target = { x, y };
          focusAt = now;
        }
      }
      const pointerIdle = ctx.pointer.idleMs();
      const idle = Math.min(pointerIdle, now - focusAt);
      if (idle > IDLE_ORBIT_MS) {
        const o = orbit(time, Math.min(w, h));
        target = { x: cx + o.x, y: cy + o.y };
      } else if (!touch && active && ctx.pointer.x >= 0 && pointerIdle <= now - focusAt) {
        const l = ctx.pointer.local(root);
        target = { x: Math.min(Math.max(l.x, 0), w), y: Math.min(Math.max(l.y, 0), h) };
      }

      rings.forEach((r, i) => {
        const k = followFactor(r.follow, dt);
        r.x += (target.x - r.x) * k;
        r.y += (target.y - r.y) * k;
        const breath = 1 + 0.06 * Math.sin((2 * Math.PI * time) / BREATH_PERIOD_S + i * 0.9);
        r.node.style.transform = `translate3d(${(r.x - r.px / 2).toFixed(2)}px, ${(r.y - r.px / 2).toFixed(2)}px, 0) scale(${breath.toFixed(3)})`;
      });

      const hover = !touch && active && ctx.pointer.x >= 0;
      for (const p of panes) {
        let goal = { x: 0, y: 0, skew: 0 };
        let pressGoal = p === focusedPane ? 0.85 : 0;
        if (hover) {
          const b = p.node.getBoundingClientRect();
          const dx = ctx.pointer.x - (b.left + b.width / 2 - p.x);
          const dy = ctx.pointer.y - (b.top + b.height / 2 - p.y);
          // Rest center = current center minus the bend already applied.
          goal = bendFor(dx, dy);
          pressGoal = Math.max(pressGoal, clamp(1 - Math.hypot(dx, dy) / 220, 0, 1));
        }
        p.x = damp(p.x, goal.x, BEND_TAU, dt);
        p.y = damp(p.y, goal.y, BEND_TAU, dt);
        p.skew = damp(p.skew, goal.skew, BEND_TAU, dt);
        p.press = damp(p.press, pressGoal, 0.2, dt);
        p.node.style.transform = `translate3d(${p.x.toFixed(2)}px, ${p.y.toFixed(2)}px, 0) skewX(${p.skew.toFixed(2)}deg)`;
        const pressStr = p.press.toFixed(2);
        if (pressStr !== p.shownPress) {
          p.shownPress = pressStr;
          p.node.style.setProperty('--press', pressStr);
        }
        const bendStr = Math.hypot(p.x, p.y).toFixed(1);
        if (bendStr !== p.shownBend) {
          p.shownBend = bendStr;
          p.node.dataset.bend = bendStr;
        }

        if (active && pressGoal > 0.55) {
          p.dwell += dt;
          if (p.dwell > 1.4 && p.node.dataset.pulse !== 'true') {
            p.node.dataset.pulse = 'true';
            if (now - lastBeat > 4000) {
              lastBeat = now;
              ctx.audio.cue('heartbeat');
              ctx.haunt?.spike(0.32);
            }
          }
        } else {
          p.dwell = 0;
          if (p.node.dataset.pulse !== 'false') p.node.dataset.pulse = 'false';
        }
      }
    },
    destroy() {
      root.removeEventListener('focusin', onFocusIn);
      root.removeEventListener('focusout', onFocusOut);
      tweens.length = 0;
      root.remove();
    },
  };
}

export default defineLayer({ id: 'lust', mount });
