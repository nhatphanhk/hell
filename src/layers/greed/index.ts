import { gsap } from 'gsap';
import { defineLayer, type LayerContext, type LayerInstance } from '../types.ts';
import './greed.css';
import { hoardFor, magnetOffset, MAX_LEVEL, nextGreed } from './greed.math.ts';

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls: string): HTMLElementTagNameMap[K] => {
  const node = document.createElement(tag);
  node.className = cls;
  return node;
};

const GOLD = ['#ffb627', '#ffd978', '#fff1c1'];

function mount(ctx: LayerContext): LayerInstance {
  const copy = ctx.config.copy.showcase;
  const reduced = ctx.motion.reduced;

  const root = el('div', 'greed');
  root.dataset.layerModule = 'greed';
  root.dataset.level = '0';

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

  const wrap = el('div', 'magnet-wrap');
  const button = el('button', 'magnet');
  button.type = 'button';
  button.dataset.test = 'magnet';
  button.setAttribute('aria-describedby', ctx.hintId);
  const label = el('span', 'magnet__label');
  label.textContent = copy.button ?? 'Take the Gold';
  button.append(label);
  wrap.append(button);

  const hoard = el('p', 'hoard');
  const count = el('span', '');
  count.dataset.test = 'hoard';
  count.textContent = '0';
  hoard.append(count, ` ${copy.hoardUnit ?? 'coins'}`);

  root.append(stack, wrap, hoard);
  ctx.slot.append(root);

  let level = 0;
  let active = false;
  let pulled = false;

  const qx = gsap.quickTo(button, 'x', { duration: 0.3, ease: 'power3.out' });
  const qy = gsap.quickTo(button, 'y', { duration: 0.3, ease: 'power3.out' });
  const lx = gsap.quickTo(label, 'x', { duration: 0.3, ease: 'power3.out' });
  const ly = gsap.quickTo(label, 'y', { duration: 0.3, ease: 'power3.out' });

  const render = (): void => {
    root.dataset.level = String(level);
    root.style.setProperty('--greed-glow', String(level / MAX_LEVEL));
    count.textContent = String(hoardFor(level));
    coins.forEach((c, i) => (c.hidden = i >= level));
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
    if (!reduced) {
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
      button.removeEventListener('click', onClick);
      root.remove();
    },
  };
}

export default defineLayer({ id: 'greed', mount });
