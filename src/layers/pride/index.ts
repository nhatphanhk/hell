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

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls: string): HTMLElementTagNameMap[K] => {
  const node = document.createElement(tag);
  node.className = cls;
  return node;
};

function mount(ctx: LayerContext): LayerInstance {
  const copy = ctx.config.copy.showcase;
  const reduced = ctx.motion.reduced;

  const root = el('div', 'mirror');
  root.dataset.layerModule = 'pride';
  root.dataset.test = 'mirror';
  root.dataset.reveal = 'spot';
  root.tabIndex = 0;
  root.setAttribute('role', 'group');
  root.setAttribute('aria-label', copy.mirrorLabel ?? 'The Mirror');
  root.setAttribute('aria-describedby', ctx.hintId);

  const tilt = el('div', 'mirror__tilt');
  const frame = el('div', 'mirror__frame');
  const glass = el('div', 'mirror__glass');
  const sheen = el('div', 'mirror__sheen');
  const spot = el('div', 'mirror__spot');
  const inscription = el('p', 'mirror__inscription');
  inscription.append(copy.inscription ?? '');
  const translation = el('span', 'visually-hidden');
  translation.textContent = ` ${copy.inscriptionTranslation ?? ''}`;
  inscription.append(translation);
  glass.append(sheen, spot, inscription);
  frame.append(glass);
  tilt.append(frame);
  root.append(tilt);
  ctx.slot.append(root);

  // Smoothed state. Spot values are px inside the mirror.
  const cur = { sx: 0, sy: 0, r: 0, tx: 0, ty: 0, sheen: 0 };
  let ready = false;
  let focused = false;
  let active = false;
  let tapSeen = 0;
  let target = { x: 0, y: 0 };
  let tiltTarget = { x: 0, y: 0 };
  const written = new Map<string, string>();
  const put = (name: string, value: string): void => {
    if (written.get(name) === value) return;
    written.set(name, value);
    root.style.setProperty(name, value);
  };

  const baseRadius = (w: number): number => (reduced ? w * 0.6 : ctx.device.narrow ? SPOT_RADIUS_NARROW_PX : SPOT_RADIUS_PX);

  const onFocus = (): void => {
    // Pointer clicks also focus the mirror; only keyboard-style focus reveals everything.
    if (!root.matches(':focus-visible')) return;
    focused = true;
    root.dataset.reveal = 'full';
    ctx.audio.cue('chime');
  };
  const onBlur = (): void => {
    focused = false;
    root.dataset.reveal = 'spot';
  };
  root.addEventListener('focus', onFocus);
  root.addEventListener('blur', onBlur);

  return {
    enter() {
      active = true;
    },
    leave() {
      active = false;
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
