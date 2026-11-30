import { gsap } from 'gsap';
import { defineLayer, type LayerContext, type LayerInstance } from '../types.ts';
import './greed.css';
import { hoardFor, magnetOffset, MAX_LEVEL, nextGreed } from './greed.math.ts';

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

function buildClaws(): SVGSVGElement {
  const svg = svgEl('svg', { class: 'greed__claws', viewBox: '0 0 160 110', 'aria-hidden': 'true', focusable: 'false' });
  svg.dataset.test = 'greed-claws';
  // Left & right skeletal hands reaching upward from the vault grate.
  const fingers = [
    'M22 110 L18 58 L12 36 M32 110 L32 48 L30 22 M43 110 L46 52 L50 28 M53 110 L59 64 L66 44',
    'M138 110 L142 58 L148 36 M128 110 L128 48 L130 22 M117 110 L114 52 L110 28 M107 110 L101 64 L94 44',
  ];
  for (const d of fingers) svg.append(svgEl('path', { class: 'greed__claw-bone', d }));
  return svg;
}

function buildCoinSigil(): SVGSVGElement {
  const svg = svgEl('svg', { class: 'magnet__sigil', viewBox: '0 0 64 64', 'aria-hidden': 'true', focusable: 'false' });
  svg.append(
    svgEl('circle', { cx: '32', cy: '32', r: '26' }),
    svgEl('path', { d: 'M22 30 C22 20 42 20 42 30 C42 37 37 40 37 46 H27 C27 40 22 37 22 30 Z' }),
    svgEl('circle', { cx: '27', cy: '30', r: '2.5' }),
    svgEl('circle', { cx: '37', cy: '30', r: '2.5' }),
  );
  return svg;
}

const GOLD = ['#ffb627', '#ffd978', '#fff1c1'];
const CURSED_SPARKS = ['#ff5533', '#ffd978', '#eef6e8'];

function mount(ctx: LayerContext): LayerInstance {
  const copy = ctx.config.copy.showcase;
  const reduced = ctx.motion.reduced;

  const root = el('div', 'greed');
  root.dataset.layerModule = 'greed';
  root.dataset.level = '0';
  root.dataset.trapped = 'false';

  const stack = el('div', 'greed__stack');
  stack.setAttribute('aria-hidden', 'true');
  const coins: HTMLElement[] = [];
  for (let i = 0; i < MAX_LEVEL; i++) {
    const coin = el('span', 'greed__coin');
    coin.style.setProperty('--i', String(i));
    coin.hidden = true;
    coins.push(coin);
    stack.append(coin);
  }
  const claws = buildClaws();
  stack.append(claws);

  const wrap = el('div', 'magnet-wrap');
  const button = el('button', 'magnet');
  button.type = 'button';
  button.dataset.test = 'magnet';
  button.setAttribute('aria-describedby', ctx.hintId);
  const label = el('span', 'magnet__label');
  label.textContent = copy.button ?? 'Take the Gold';
  button.append(buildCoinSigil(), label);
  wrap.append(button);

  const hoard = el('p', 'hoard');
  const count = el('span', '');
  count.dataset.test = 'hoard';
  count.textContent = '0';
  hoard.append(count, ` ${copy.hoardUnit ?? 'coins'}`);

  const taunt = el('p', 'greed__taunt');
  taunt.setAttribute('aria-hidden', 'true');
  taunt.dataset.test = 'greed-taunt';
  taunt.textContent = ctx.haunt?.omen(0) ?? 'JUST ONE MORE';

  root.append(stack, wrap, hoard, taunt);
  ctx.slot.append(root);

  let level = 0;
  let active = false;
  let pulled = false;
  let trapTimer = 0;

  const qx = gsap.quickTo(button, 'x', { duration: 0.3, ease: 'power3.out' });
  const qy = gsap.quickTo(button, 'y', { duration: 0.3, ease: 'power3.out' });
  const lx = gsap.quickTo(label, 'x', { duration: 0.3, ease: 'power3.out' });
  const ly = gsap.quickTo(label, 'y', { duration: 0.3, ease: 'power3.out' });

  const render = (): void => {
    root.dataset.level = String(level);
    root.style.setProperty('--greed-glow', String(level / MAX_LEVEL));
    count.textContent = String(hoardFor(level));
    coins.forEach((c, i) => (c.hidden = i >= level));
    if (!reduced && level >= 4) {
      taunt.textContent = ctx.haunt?.omen(0) ?? 'JUST ONE MORE';
    }
  };

  const springBack = (): void => {
    pulled = false;
    gsap.to([button, label], { x: 0, y: 0, duration: 0.9, ease: 'elastic.out(1, 0.4)', overwrite: 'auto' });
  };

  const center = (): { x: number; y: number } => {
    const r = button.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  };

  const collapse = (): void => {
    const trapText = ctx.haunt?.omen(1) ?? 'THE VAULT TAKES ITS DUE';
    if (!reduced) {
      root.dataset.trapped = 'true';
      taunt.textContent = trapText;
      window.clearTimeout(trapTimer);
      trapTimer = window.setTimeout(() => {
        root.dataset.trapped = 'false';
      }, 2200);

      const falling = coins.filter((c) => !c.hidden);
      falling.forEach((c) => {
        gsap.to(c, {
          y: 90 + ctx.rng() * 40,
          x: (ctx.rng() - 0.5) * 160,
          rotation: (ctx.rng() - 0.5) * 360,
          opacity: 0,
          duration: 0.8,
          ease: 'power2.in',
          onComplete: () => gsap.set(c, { clearProps: 'transform,opacity' }),
        });
      });
      gsap.fromTo(
        claws,
        { y: 0, scale: 1 },
        { y: -48, scale: 1.18, duration: 0.16, yoyo: true, repeat: 1, ease: 'power3.out', clearProps: 'transform' },
      );
      const c = center();
      ctx.particles.burst({ x: c.x, y: c.y, count: 32, speed: 240, colors: CURSED_SPARKS });
      ctx.atmosphere.pulse(0.14, c);
      ctx.audio.cue('apparition');
      ctx.haunt?.spike(0.6, trapText);
    }
    ctx.audio.cue('collapse');
    ctx.announce(copy.collapse ?? 'The hoard collapses. Nothing is left.');
  };

  const onClick = (): void => {
    level = nextGreed(level);
    if (level === 0) {
      // Keep the falling coins visible until their tween ends; the counter resets at once.
      collapse();
      root.dataset.level = '0';
      root.style.setProperty('--greed-glow', '0');
      count.textContent = '0';
      if (reduced) coins.forEach((c) => (c.hidden = true));
      else window.setTimeout(() => level === 0 && coins.forEach((c) => (c.hidden = true)), 820);
      return;
    }
    coins.forEach((c) => gsap.set(c, { clearProps: 'transform,opacity' }));
    render();
    ctx.audio.cue('coin', { pitch: 2 * level });
    if (!reduced) {
      const c = center();
      ctx.particles.burst({ x: c.x, y: c.y, count: 6 * level, speed: 120 + 40 * level, colors: GOLD });
      if (level >= 5) ctx.haunt?.spike(0.14);
    }
    ctx.announce(`Hoard: ${hoardFor(level)} ${copy.hoardUnit ?? 'coins'}`);
  };
  button.addEventListener('click', onClick);

  return {
    enter() {
      active = true;
    },
    leave() {
      active = false;
      if (pulled) springBack();
    },
    update() {
      if (reduced || !active) return;
      if (ctx.device.coarse || ctx.pointer.type !== 'mouse' || ctx.pointer.x < 0) return;
      const r = wrap.getBoundingClientRect();
      const m = magnetOffset(ctx.pointer.x - (r.left + r.width / 2), ctx.pointer.y - (r.top + r.height / 2));
      if (m.button.x === 0 && m.button.y === 0) {
        if (pulled) springBack();
        return;
      }
      pulled = true;
      qx(m.button.x);
      qy(m.button.y);
      // The label sits inside the button, so it moves by the difference.
      lx(m.label.x - m.button.x);
      ly(m.label.y - m.button.y);
    },
    destroy() {
      window.clearTimeout(trapTimer);
      button.removeEventListener('click', onClick);
      root.remove();
    },
  };
}

export default defineLayer({ id: 'greed', mount });
