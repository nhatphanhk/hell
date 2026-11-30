import { gsap } from 'gsap';
import { damp } from '../../core/depth.ts';
import { clamp, lerp } from '../../core/math.ts';
import { defineLayer, type LayerContext, type LayerInstance } from '../types.ts';
import './envy.css';
import { BLINK_MS, covet, leanFor, MIMIC_TAU, mirrorX, nextBlinkDelay, pupilOffset } from './envy.math.ts';

const SVG_NS = 'http://www.w3.org/2000/svg';
const EYES = 5;
const CARDS = 4;
/** Eye drawing: viewBox 100 x 60, sclera half height 26 is the "radius" the pupil clamp uses. */
const EYE_W = 100;
const EYE_RADIUS = 26;
const PUPIL_TAU = 0.1;
const LEAN_TAU = 0.12;
const GLOW_TAU = 0.15;
const CUE_GAP_MS = 1000;
const MIMIC_PX = 56;
const STALK_IDLE_MS = 4200;

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls: string): HTMLElementTagNameMap[K] => {
  const node = document.createElement(tag);
  node.className = cls;
  return node;
};
const svg = <K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string>): SVGElementTagNameMap[K] => {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  return node;
};

function buildMimicSigil(): SVGSVGElement {
  const node = svg('svg', { class: 'mimic__sigil', viewBox: '0 0 60 60', 'aria-hidden': 'true', focusable: 'false' });
  node.append(
    svg('circle', { class: 'mimic__halo', cx: '30', cy: '30', r: '26' }),
    svg('path', { class: 'mimic__eye', d: 'M12 30 Q30 14 48 30 Q30 46 12 30 Z' }),
    svg('ellipse', { class: 'mimic__core', cx: '30', cy: '30', rx: '3.5', ry: '9' }),
  );
  return node;
}

function mount(ctx: LayerContext): LayerInstance {
  const copy = ctx.config.copy.showcase;
  const reduced = ctx.motion.reduced;
  const clipId = `envy-eye-${ctx.config.id}`;

  const root = el('div', 'envy');
  root.dataset.layerModule = 'envy';
  root.dataset.stare = 'false';
  root.classList.toggle('envy--still', reduced);

  const eyesEl = el('div', 'eyes');
  eyesEl.setAttribute('aria-hidden', 'true');
  const eyes = Array.from({ length: EYES }, (_, i) => {
    const node = svg('svg', { class: 'eye', viewBox: '0 0 100 60', focusable: 'false' });
    const defs = svg('defs', {});
    const clip = svg('clipPath', { id: `${clipId}-${i}` });
    clip.append(svg('ellipse', { cx: '50', cy: '30', rx: '46', ry: String(EYE_RADIUS) }));
    defs.append(clip);
    const sclera = svg('ellipse', { class: 'eye__sclera', cx: '50', cy: '30', rx: '46', ry: String(EYE_RADIUS) });
    const veins = svg('path', {
      class: 'eye__veins',
      d: 'M7 30 L21 24 L27 29 M12 18 L24 22 M93 30 L79 26 L73 32 M88 42 L76 38 M32 9 L38 16 M68 51 L62 44',
      'clip-path': `url(#${clipId}-${i})`,
    });
    const look = svg('g', { class: 'eye__look', 'clip-path': `url(#${clipId}-${i})` });
    const iris = svg('circle', { class: 'eye__iris', cx: '50', cy: '30', r: '17' });
    const pupil = svg('circle', { class: 'eye__pupil', cx: '50', cy: '30', r: '8' });
    pupil.setAttribute('data-test', `pupil-${i}`);
    look.append(iris, pupil);
    const lid = svg('rect', { class: 'eye__lid', x: '0', y: '0', width: '100', height: '0', 'clip-path': `url(#${clipId}-${i})` });
    node.append(defs, sclera, veins, look, lid);
    eyesEl.append(node);
    return { node, look, iris, lid, pupil, x: 0, y: 0, nextBlink: 0, lidTween: null as gsap.core.Tween | null };
  });

  const cardsEl = el('div', 'cards');
  const labels = [copy.card1, copy.card2, copy.card3, copy.card4];
  const cards = Array.from({ length: CARDS }, (_, i) => {
    const node = el('article', 'card');
    node.tabIndex = 0;
    node.setAttribute('aria-describedby', ctx.hintId);
    node.dataset.test = `card-${i}`;
    node.dataset.glow = '1.00';
    node.dataset.lean = '0';
    const thorns = svg('svg', { class: 'card__thorns', viewBox: '0 0 100 100', preserveAspectRatio: 'none', 'aria-hidden': 'true', focusable: 'false' });
    thorns.append(
      svg('path', { d: 'M0 24 L14 28 L0 34 M0 64 L16 68 L0 74 M100 24 L86 28 L100 34 M100 64 L84 68 L100 74' }),
    );
    const h = el('h3', 'card__title');
    h.textContent = labels[i] ?? `Card ${i + 1}`;
    node.append(thorns, h);
    cardsEl.append(node);
    return { node, glow: 1, lean: 0 };
  });

  root.append(eyesEl, cardsEl);
  ctx.slot.append(root);

  const mimic = el('div', 'mimic');
  mimic.setAttribute('aria-hidden', 'true');
  mimic.dataset.test = 'mimic';
  mimic.dataset.stalking = 'false';
  mimic.append(buildMimicSigil());
  const mim = { x: 0, y: 0, ready: false };

  let active = false;
  let hovered: number | null = null;
  let focused: number | null = null;
  let lastCovet: number | null = null;
  let lastCue = -Infinity;
  let tapSeen = 0;
  let tapPoint: { x: number; y: number } | null = null;
  let stalkSpiked = false;

  const cardAt = (t: EventTarget | null): number => cards.findIndex((c) => c.node === t || (t instanceof Node && c.node.contains(t)));
  const onEnter = (e: PointerEvent): void => {
    if (e.pointerType === 'touch') return;
    hovered = cardAt(e.currentTarget);
  };
  const onLeave = (e: PointerEvent): void => {
    if (e.pointerType === 'touch') return;
    if (hovered === cardAt(e.currentTarget)) hovered = null;
  };
  const onFocusIn = (e: FocusEvent): void => {
    const i = cardAt(e.target);
    focused = i < 0 ? null : i;
  };
  const onFocusOut = (): void => {
    focused = null;
  };
  cards.forEach((c) => {
    c.node.addEventListener('pointerenter', onEnter);
    c.node.addEventListener('pointerleave', onLeave);
  });
  root.addEventListener('focusin', onFocusIn);
  root.addEventListener('focusout', onFocusOut);

  const blink = (i: number): void => {
    const eye = eyes[i];
    if (!eye) return;
    ctx.gsap.add(() => {
      eye.lidTween?.kill();
      eye.lidTween = gsap.to(eye.lid, { attr: { height: 60 }, duration: BLINK_MS / 2000, ease: 'sine.inOut', yoyo: true, repeat: 1 });
    });
  };

  return {
    enter() {
      active = true;
    },
    leave() {
      active = false;
      hovered = null;
      stalkSpiked = false;
      root.dataset.stare = 'false';
    },
    update(dt, time) {
      if (!root.offsetWidth) return;
      const rect = root.getBoundingClientRect();
      const touch = ctx.device.coarse || ctx.pointer.type !== 'mouse';
      const idx = hovered ?? focused;

      // Covet: glow transfer is shown in both motion modes; the lean only in full motion.
      const glows = idx === null ? cards.map(() => 1) : covet(idx, cards.map(() => 1));
      cards.forEach((c, n) => {
        const goalGlow = glows[n] ?? 1;
        const goalLean = reduced ? 0 : leanFor(n, idx);
        c.glow = reduced ? goalGlow : damp(c.glow, goalGlow, GLOW_TAU, dt);
        c.lean = damp(c.lean, goalLean, LEAN_TAU, dt);
        c.node.dataset.glow = goalGlow.toFixed(2);
        c.node.dataset.lean = String(goalLean);
        c.node.style.setProperty('--glow', c.glow.toFixed(3));
        c.node.style.transform = reduced ? '' : `perspective(700px) rotateY(${c.lean.toFixed(2)}deg)`;
      });
      if (idx !== lastCovet) {
        lastCovet = idx;
        const now = performance.now();
        if (idx !== null && now - lastCue >= CUE_GAP_MS) {
          lastCue = now;
          ctx.audio.cue('blink');
        }
      }

      // Pupils: a coveted card first, then the last tap on touch, else the pointer.
      const tap = ctx.pointer.lastTap;
      if (tap && tap.t !== tapSeen) {
        tapSeen = tap.t;
        tapPoint = { x: tap.x, y: tap.y };
      }
      let target: { x: number; y: number } | null = null;
      if (idx !== null) {
        const b = cards[idx]!.node.getBoundingClientRect();
        target = { x: b.left + b.width / 2, y: b.top + b.height / 2 };
      } else if (touch) target = tapPoint;
      else if (ctx.pointer.x >= 0) target = { x: ctx.pointer.x, y: ctx.pointer.y };

      const idleMs = ctx.pointer.idleMs();
      const stalking = !reduced && !touch && active && ctx.pointer.x >= 0 && idleMs > STALK_IDLE_MS;
      if (root.dataset.stare !== String(stalking)) root.dataset.stare = String(stalking);

      eyes.forEach((eye, i) => {
        const b = eye.node.getBoundingClientRect();
        const scale = b.width / EYE_W || 1;
        const off = target
          ? pupilOffset((target.x - (b.left + b.width / 2)) / scale, (target.y - (b.top + b.height / 2)) / scale, EYE_RADIUS)
          : { x: 0, y: 0 };
        eye.x = reduced ? off.x : damp(eye.x, off.x, PUPIL_TAU, dt);
        eye.y = reduced ? off.y : damp(eye.y, off.y, PUPIL_TAU, dt);
        if (reduced) {
          // The reduced page allows no inline transforms, so the pupil moves by its own coordinates.
          eye.iris.setAttribute('cx', (50 + eye.x).toFixed(2));
          eye.iris.setAttribute('cy', (30 + eye.y).toFixed(2));
          eye.pupil.setAttribute('cx', (50 + eye.x).toFixed(2));
          eye.pupil.setAttribute('cy', (30 + eye.y).toFixed(2));
        } else {
          // Subtle manic tremor when staring closely.
          const jitter = stalking ? Math.sin(time * 26 + i * 2.1) * 0.65 : 0;
          eye.look.style.transform = `translate(${(eye.x + jitter).toFixed(2)}px, ${(eye.y - jitter).toFixed(2)}px)`;
        }

        if (!reduced && active) {
          if (eye.nextBlink === 0) eye.nextBlink = time + nextBlinkDelay(ctx.rng);
          else if (time >= eye.nextBlink) {
            eye.nextBlink = time + nextBlinkDelay(ctx.rng);
            blink(i);
          }
        }
      });

      // Mimic: full motion and a fine pointer only.
      const showMimic = !reduced && !touch && active && ctx.pointer.x >= 0;
      if (showMimic !== mimic.isConnected) {
        if (showMimic) {
          mim.ready = false;
          root.append(mimic);
        } else mimic.remove();
      }
      if (showMimic) {
        const realX = ctx.pointer.x - rect.left;
        const realY = ctx.pointer.y - rect.top;
        const mirroredX = mirrorX(realX, rect.width / 2);
        // After prolonged idle (well past the 3 s mirrored settle test), the mimic creeps toward the real cursor.
        const creep = stalking ? clamp((idleMs - STALK_IDLE_MS) / 6000, 0, 0.72) : 0;
        const gx = lerp(mirroredX, realX, creep);
        const gy = realY;
        mimic.dataset.stalking = String(stalking);
        if (stalking && !stalkSpiked) {
          stalkSpiked = true;
          ctx.audio.cue('whisper');
          ctx.haunt?.spike(0.38, ctx.haunt?.omen(1) ?? 'DO NOT TURN AROUND');
        } else if (!stalking) {
          stalkSpiked = false;
        }
        if (!mim.ready) {
          mim.x = gx;
          mim.y = gy;
          mim.ready = true;
        }
        mim.x = damp(mim.x, gx, stalking ? 1.4 : MIMIC_TAU, dt);
        mim.y = damp(mim.y, gy, MIMIC_TAU, dt);
        mimic.style.transform = `translate3d(${(mim.x - MIMIC_PX / 2).toFixed(2)}px, ${(mim.y - MIMIC_PX / 2).toFixed(2)}px, 0)`;
      }
    },
    destroy() {
      cards.forEach((c) => {
        c.node.removeEventListener('pointerenter', onEnter);
        c.node.removeEventListener('pointerleave', onLeave);
      });
      root.removeEventListener('focusin', onFocusIn);
      root.removeEventListener('focusout', onFocusOut);
      eyes.forEach((e) => e.lidTween?.kill());
      mimic.remove();
      root.remove();
    },
  };
}

export default defineLayer({ id: 'envy', mount });
