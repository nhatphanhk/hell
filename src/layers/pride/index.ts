import { damp } from '../../core/depth.ts';
import { defineLayer, type LayerContext, type LayerInstance } from '../types.ts';
import './pride.css';
import {
  driftPath,
  IDLE_DRIFT_MS,
  REVEAL_TAU,
  sheenFor,
  SPOT_RADIUS_NARROW_PX,
  SPOT_RADIUS_PX,
  SPOT_TAU,
  tiltFor,
  TILT_TAU,
} from './pride.math.ts';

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

function buildPhantom(): SVGSVGElement {
  const svg = svgEl('svg', { class: 'mirror__phantom', viewBox: '0 0 200 260', 'aria-hidden': 'true', focusable: 'false' });
  svg.dataset.test = 'pride-phantom';
  // Hooded figure silhouette + gaunt skull face + hollow eyes lurking behind the mirror.
  svg.append(
    svgEl('path', {
      class: 'phantom__cloak',
      d: 'M24 260 C26 175 45 142 64 128 C52 108 52 72 72 48 C88 30 112 30 128 48 C148 72 148 108 136 128 C155 142 174 175 176 260 Z',
    }),
    svgEl('path', {
      class: 'phantom__face',
      d: 'M74 84 C74 56 126 56 126 84 C126 108 116 128 100 132 C84 128 74 108 74 84 Z',
    }),
    svgEl('ellipse', { class: 'phantom__socket', cx: '87', cy: '86', rx: '7.5', ry: '5.5' }),
    svgEl('ellipse', { class: 'phantom__socket', cx: '113', cy: '86', rx: '7.5', ry: '5.5' }),
    svgEl('circle', { class: 'phantom__iris', cx: '87', cy: '86', r: '2.2' }),
    svgEl('circle', { class: 'phantom__iris', cx: '113', cy: '86', r: '2.2' }),
    svgEl('path', { class: 'phantom__mouth', d: 'M90 112 Q100 120 110 112 L106 118 M95 114 L95 119 M100 115 L100 120 M105 114 L105 119' }),
  );
  return svg;
}

function buildCracks(): SVGSVGElement {
  const svg = svgEl('svg', { class: 'mirror__cracks', viewBox: '0 0 200 260', 'aria-hidden': 'true', focusable: 'false' });
  const lines = [
    'M168 32 L134 78 L142 104 L118 138',
    'M134 78 L108 86 L92 106',
    'M28 210 L66 174 L84 182 L106 154',
  ];
  for (const d of lines) svg.append(svgEl('path', { d }));
  return svg;
}

function buildOrnaments(): SVGSVGElement {
  const svg = svgEl('svg', { class: 'mirror__ornaments', viewBox: '0 0 200 260', 'aria-hidden': 'true', focusable: 'false' });
  for (const d of [
    'M8 38 V8 H38 M14 26 L26 14',
    'M162 8 H192 V38 M174 14 L186 26',
    'M8 222 V252 H38 M14 234 L26 246',
    'M162 252 H192 V222 M174 246 L186 234',
  ]) {
    svg.append(svgEl('path', { d }));
  }
  return svg;
}

function mount(ctx: LayerContext): LayerInstance {
  const copy = ctx.config.copy.showcase;
  const reduced = ctx.motion.reduced;

  const root = el('div', 'mirror');
  root.dataset.layerModule = 'pride';
  root.dataset.test = 'mirror';
  root.dataset.reveal = 'spot';
  root.dataset.haunted = 'false';
  root.tabIndex = 0;
  root.setAttribute('role', 'group');
  root.setAttribute('aria-label', copy.mirrorLabel ?? 'The Mirror');
  root.setAttribute('aria-describedby', ctx.hintId);

  const tilt = el('div', 'mirror__tilt');
  const frame = el('div', 'mirror__frame');
  const glass = el('div', 'mirror__glass');
  const sheen = el('div', 'mirror__sheen');
  const spot = el('div', 'mirror__spot');
  const phantom = buildPhantom();
  const cracks = buildCracks();
  const inscription = el('p', 'mirror__inscription');
  inscription.append(copy.inscription ?? '');
  const translation = el('span', 'visually-hidden');
  translation.textContent = ` ${copy.inscriptionTranslation ?? ''}`;
  inscription.append(translation);

  const bleedText = ctx.haunt?.omen(0) ?? 'IT WAS NEVER YOUR REFLECTION';
  const bleed = el('p', 'mirror__bleed');
  bleed.setAttribute('aria-hidden', 'true');
  bleed.dataset.test = 'pride-bleed';
  bleed.textContent = bleedText;

  glass.append(phantom, cracks, sheen, spot, inscription, bleed);
  frame.append(buildOrnaments(), glass);
  tilt.append(frame);
  root.append(tilt);
  ctx.slot.append(root);

  // Smoothed state. Spot values are px inside the mirror.
  const cur = { sx: 0, sy: 0, r: 0, tx: 0, ty: 0, sheen: 0 };
  let ready = false;
  let focused = false;
  let active = false;
  let tapSeen = 0;
  let linger = 0;
  let haunted = false;
  let hauntCooldown = 0;
  let target = { x: 0, y: 0 };
  let tiltTarget = { x: 0, y: 0 };
  const written = new Map<string, string>();
  const put = (name: string, value: string): void => {
    if (written.get(name) === value) return;
    written.set(name, value);
    root.style.setProperty(name, value);
  };

  const baseRadius = (w: number): number => (reduced ? w * 0.6 : ctx.device.narrow ? SPOT_RADIUS_NARROW_PX : SPOT_RADIUS_PX);

  const setHaunted = (next: boolean): void => {
    if (haunted === next) return;
    haunted = next;
    root.dataset.haunted = String(next);
    if (next && !reduced) {
      ctx.audio.cue('apparition');
      ctx.haunt?.spike(0.45, bleedText);
    }
  };

  const onFocus = (): void => {
    // Pointer clicks also focus the mirror; only keyboard-style focus reveals everything.
    if (!root.matches(':focus-visible')) return;
    focused = true;
    root.dataset.reveal = 'full';
    ctx.audio.cue('chime');
    if (!reduced) setHaunted(true);
  };
  const onBlur = (): void => {
    focused = false;
    root.dataset.reveal = 'spot';
    setHaunted(false);
    linger = 0;
  };
  root.addEventListener('focus', onFocus);
  root.addEventListener('blur', onBlur);

  return {
    enter() {
      active = true;
    },
    leave() {
      active = false;
      linger = 0;
      setHaunted(false);
    },
    update(dt, time) {
      const w = root.offsetWidth;
      const h = root.offsetHeight;
      if (!w || !h) return;
      const full = Math.hypot(w, h);
      const rTarget = focused ? full : baseRadius(w);

      if (reduced) {
        cur.sx = w / 2;
        cur.sy = h / 2;
        cur.r = rTarget;
        cur.tx = 0;
        cur.ty = 0;
        cur.sheen = 0;
      } else {
        const local = ctx.pointer.local(root);
        const touch = ctx.device.coarse || ctx.pointer.type !== 'mouse';
        if (!ready) {
          cur.sx = target.x = w / 2;
          cur.sy = target.y = h / 2;
          cur.r = rTarget;
          ready = true;
        }
        if (!touch) {
          if (active && ctx.pointer.x >= 0) {
            target = { x: Math.min(Math.max(local.x, 0), w), y: Math.min(Math.max(local.y, 0), h) };
            tiltTarget = tiltFor(local.nx, local.ny);
          } else tiltTarget = { x: 0, y: 0 };
        } else {
          tiltTarget = { x: 0, y: 0 };
          const tap = ctx.pointer.lastTap;
          if (tap && tap.t !== tapSeen) {
            tapSeen = tap.t;
            // A tap sends no pointermove, so place it from the tap's own coordinates.
            const r = root.getBoundingClientRect();
            const x = tap.x - r.left;
            const y = tap.y - r.top;
            if (x >= 0 && y >= 0 && x <= r.width && y <= r.height) target = { x, y };
          }
          if (ctx.pointer.idleMs() > IDLE_DRIFT_MS) {
            const p = driftPath(time);
            target = { x: w / 2 + p.x * 0.3 * w, y: h / 2 + p.y * 0.3 * h };
          }
        }
        cur.sx = damp(cur.sx, target.x, SPOT_TAU, dt);
        cur.sy = damp(cur.sy, target.y, SPOT_TAU, dt);
        cur.tx = damp(cur.tx, tiltTarget.x, TILT_TAU, dt);
        cur.ty = damp(cur.ty, tiltTarget.y, TILT_TAU, dt);
        cur.sheen = damp(cur.sheen, sheenFor(touch ? 0 : local.nx), TILT_TAU, dt);
        cur.r = damp(cur.r, rTarget, REVEAL_TAU, dt);

        // Staring into the dark mirror or holding focus wakes the figure behind the glass.
        if (active && (ctx.pointer.inside(root) || focused)) {
          linger += dt;
          if (linger > 2.2 && !haunted && time > hauntCooldown) {
            setHaunted(true);
            hauntCooldown = time + 8;
          }
        } else {
          linger = Math.max(0, linger - dt * 2);
          if (linger === 0 && !focused) setHaunted(false);
        }
      }

      put('--spot-x', `${cur.sx.toFixed(1)}px`);
      put('--spot-y', `${cur.sy.toFixed(1)}px`);
      put('--spot-r', `${cur.r.toFixed(1)}px`);
      put('--tilt-x', `${cur.tx.toFixed(3)}deg`);
      put('--tilt-y', `${cur.ty.toFixed(3)}deg`);
      put('--sheen', `${cur.sheen.toFixed(2)}%`);
    },
    destroy() {
      root.removeEventListener('focus', onFocus);
      root.removeEventListener('blur', onBlur);
      root.remove();
    },
  };
}

export default defineLayer({ id: 'pride', mount });
