import { gsap } from 'gsap';
import { defineLayer, type LayerContext, type LayerInstance } from '../types.ts';
import './gluttony.css';
import { GROW_S, GROW_SHARES, GULP_S, GULP_SHARE, gulpTarget, RELAX_S, rowShares, TILES } from './gluttony.math.ts';

const SVG_NS = 'http://www.w3.org/2000/svg';
const CRUMBS = ['#ff9f1c', '#a8431c', '#c92a2a'];
/** One simple stroked emblem per dish: bread, wine, honey, marrow, ash. */
const EMBLEMS = [
  'M6 26c0-8 8-14 18-14s18 6 18 14v8H6z M16 20v6 M24 18v8 M32 20v6',
  'M14 6h20l-2 14a8 8 0 0 1-16 0z M24 28v12 M16 42h16',
  'M24 6c6 8 10 12 10 18a10 10 0 0 1-20 0c0-6 4-10 10-18z M18 26c0 3 2 5 6 5',
  'M8 18c0-6 8-8 16-8s16 2 16 8-4 6-4 10 4 4 4 8-8 6-16 6-16-2-16-6 4-4 4-8-4-4-4-10z M22 22h4 M22 30h4',
  'M10 38c4-2 6-8 8-14s6-10 12-12c-2 6-2 10 0 14s6 6 8 12z M14 42h22',
];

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

function buildJaws(): SVGSVGElement {
  const svg = svgEl('svg', { class: 'tile__jaws', viewBox: '0 0 100 100', preserveAspectRatio: 'none', 'aria-hidden': 'true', focusable: 'false' });
  svg.append(
    svgEl('path', { class: 'tile__fangs-top', d: 'M0 0 L12 22 L24 0 L38 26 L50 0 L62 24 L76 0 L88 22 L100 0 Z' }),
    svgEl('path', { class: 'tile__fangs-bot', d: 'M0 100 L14 78 L26 100 L40 74 L52 100 L64 76 L78 100 L90 78 L100 100 Z' }),
  );
  return svg;
}

function buildBiteMark(): SVGSVGElement {
  const svg = svgEl('svg', { class: 'tile__bitemark', viewBox: '0 0 80 80', 'aria-hidden': 'true', focusable: 'false' });
  svg.append(
    svgEl('path', {
      class: 'tile__bite-arc',
      d: 'M14 26 Q40 6 66 26 M14 54 Q40 74 66 54 M22 22 L24 30 M34 16 L35 25 M46 16 L45 25 M58 22 L56 30 M22 58 L24 50 M34 64 L35 55 M46 64 L45 55 M58 58 L56 50',
    }),
  );
  return svg;
}

function mount(ctx: LayerContext): LayerInstance {
  const copy = ctx.config.copy.showcase;
  const reduced = ctx.motion.reduced;
  const names = [copy.dish1, copy.dish2, copy.dish3, copy.dish4, copy.dish5];
  const descs = [copy.desc1, copy.desc2, copy.desc3, copy.desc4, copy.desc5];
  const darkOmen = ctx.haunt?.omen(0) ?? 'STILL WARM INSIDE';

  const root = el('div', 'gluttony');
  root.dataset.layerModule = 'gluttony';
  const feast = el('div', 'feast');
  feast.dataset.test = 'feast';

  const shares = new Array<number>(TILES).fill(1);
  const fades = new Array<number>(TILES).fill(1);
  const tiles = Array.from({ length: TILES }, (_, i) => {
    const tile = el('button', 'tile');
    tile.type = 'button';
    tile.dataset.test = `tile-${i}`;
    tile.setAttribute('aria-expanded', 'false');
    tile.setAttribute('aria-describedby', ctx.hintId);
    const emblem = document.createElementNS(SVG_NS, 'svg');
    emblem.setAttribute('class', 'tile__emblem');
    emblem.setAttribute('viewBox', '0 0 48 48');
    emblem.setAttribute('aria-hidden', 'true');
    emblem.setAttribute('focusable', 'false');
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', EMBLEMS[i] ?? '');
    emblem.append(path);
    const label = el('span', 'tile__label');
    label.textContent = names[i] ?? `Dish ${i + 1}`;
    const desc = el('span', 'tile__desc');
    desc.textContent = descs[i] ?? '';
    const omen = el('span', 'tile__omen');
    omen.setAttribute('aria-hidden', 'true');
    omen.textContent = darkOmen;
    tile.append(buildJaws(), buildBiteMark(), emblem, label, desc, omen);
    feast.append(tile);
    return { tile, label };
  });
  root.append(feast);
  ctx.slot.append(root);

  const paint = (): void => {
    tiles.forEach(({ tile, label }, i) => {
      const s = shares[i] ?? 1;
      tile.style.flexGrow = String(s);
      tile.dataset.share = s.toFixed(2);
      const f = fades[i] ?? 1;
      label.style.opacity = f === 1 ? '' : String(f);
    });
  };
  paint();

  let feeding = -1;
  let hover = -1;
  let focus = -1;
  let biteTimer = 0;
  let tweens: gsap.core.Tween[] = [];
  const touchMode = (): boolean => ctx.device.coarse || ctx.device.narrow;

  const stopTweens = (): void => {
    tweens.forEach((t) => t.kill());
    tweens = [];
  };

  const setGulped = (j: number): void => {
    tiles.forEach(({ tile }, i) => {
      if (i === j) tile.dataset.gulped = '';
      else delete tile.dataset.gulped;
    });
  };

  const gulp = (i: number): void => {
    const j = gulpTarget(i, TILES);
    setGulped(j);
    const feeder = tiles[i]?.tile;
    if (feeder) {
      feeder.dataset.biting = 'true';
      window.clearTimeout(biteTimer);
      biteTimer = window.setTimeout(() => delete feeder.dataset.biting, 500);
    }
    const to = { share: GULP_SHARE, fade: 0 };
    tweens.push(
      gsap.to(
        { share: shares[j] ?? 1, fade: fades[j] ?? 1 },
        {
          ...to,
          duration: GULP_S,
          ease: 'power2.out',
          onUpdate() {
            const v = this.targets()[0] as { share: number; fade: number };
            shares[j] = v.share;
            fades[j] = v.fade;
            paint();
          },
          onComplete() {
            shares[j] = GULP_SHARE;
            fades[j] = 0;
            paint();
          },
        },
      ),
      gsap.fromTo(feeder ?? feast, { scale: 1 }, { scale: 1.03, duration: 0.15, yoyo: true, repeat: 1, clearProps: 'transform' }),
    );
    const r = (feeder ?? feast).getBoundingClientRect();
    ctx.particles.burst({ x: r.left + r.width / 2, y: r.top + r.height / 2, count: 18, speed: 180, colors: CRUMBS });
    ctx.atmosphere.pulse(0.11, { x: r.left + r.width / 2, y: r.top + r.height / 2 });
    ctx.audio.cue('gulp');
    ctx.haunt?.spike(0.42);
    ctx.announce(`${names[i] ?? 'The dish'} swallows ${names[j] ?? 'its neighbor'}.`);
  };

  const apply = (target: number, gulped: number): void => {
    const v = rowShares(target, gulped);
    v.forEach((s, i) => {
      shares[i] = s;
      fades[i] = i === gulped ? 0 : 1;
    });
    paint();
  };

  const relax = (): void => {
    setGulped(-1);
    if (reduced) return apply(-1, -1);
    const proxies = shares.map((s, i) => ({ share: s, fade: fades[i] ?? 1 }));
    tweens.push(
      gsap.to(proxies, {
        share: 1,
        fade: 1,
        duration: RELAX_S,
        ease: 'power1.inOut',
        onUpdate() {
          proxies.forEach((p, i) => {
            shares[i] = p.share;
            fades[i] = p.fade;
          });
          paint();
        },
        onComplete() {
          apply(-1, -1);
        },
      }),
    );
  };

  const feed = (i: number): void => {
    if (i === feeding) return;
    stopTweens();
    feeding = i;
    tiles.forEach(({ tile }, k) => tile.setAttribute('aria-expanded', String(k === i)));
    if (i < 0) return relax();
    setGulped(-1);
    if (reduced) {
      apply(i, gulpTarget(i, TILES));
      setGulped(gulpTarget(i, TILES));
      ctx.audio.cue('gulp');
      return;
    }
    // Everyone else eases back to 1 while the feeder grows from where it is.
    const proxies = shares.map((s, k) => ({ share: s, fade: fades[k] ?? 1 }));
    const duration = (GROW_S * (GROW_SHARES - (shares[i] ?? 1))) / (GROW_SHARES - 1);
    tweens.push(
      gsap.to(proxies, {
        share: (k: number) => (k === i ? GROW_SHARES : 1),
        fade: 1,
        duration: Math.max(duration, 0.01),
        ease: 'power1.in',
        onUpdate() {
          proxies.forEach((p, k) => {
            shares[k] = p.share;
            fades[k] = p.fade;
          });
          paint();
        },
        onComplete() {
          apply(i, -1);
          gulp(i);
        },
      }),
    );
  };

  const settle = (): void => feed(hover >= 0 ? hover : focus);

  const cleanups: Array<() => void> = [];
  tiles.forEach(({ tile }, i) => {
    const on = <E extends Event>(type: string, fn: (e: E) => void): void => {
      tile.addEventListener(type, fn as EventListener);
      cleanups.push(() => tile.removeEventListener(type, fn as EventListener));
    };
    on<PointerEvent>('pointerenter', (e) => {
      if (touchMode() || e.pointerType !== 'mouse') return;
      hover = i;
      settle();
    });
    on<PointerEvent>('pointerleave', (e) => {
      if (touchMode() || e.pointerType !== 'mouse') return;
      if (hover === i) hover = -1;
      settle();
    });
    on('focus', () => {
      if (touchMode()) return;
      focus = i;
      settle();
    });
    on('blur', () => {
      if (focus === i) focus = -1;
      if (!touchMode()) settle();
    });
    on('click', () => {
      if (touchMode()) feed(feeding === i ? -1 : i);
    });
  });

  return {
    enter() {},
    leave() {
      hover = -1;
      focus = -1;
      if (feeding >= 0) {
        // Leaving the stop ends the feast whatever the pointer did.
        feed(-1);
      }
    },
    update() {},
    destroy() {
      window.clearTimeout(biteTimer);
      stopTweens();
      cleanups.forEach((fn) => fn());
      root.remove();
    },
  };
}

export default defineLayer({ id: 'gluttony', mount });
