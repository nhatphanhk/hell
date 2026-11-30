import { gsap } from 'gsap';
import { defineLayer, type LayerContext, type LayerInstance } from '../types.ts';
import './wrath.css';
import {
  COOL_S,
  createRateLimiter,
  DRAW_S,
  FADE_S,
  fracturePath,
  MAX_FRACTURES,
  MAX_STRIKES,
  type Point,
  shakeKeyframes,
  toD,
  WINDOW_MS,
} from './wrath.math.ts';

const SVG_NS = 'http://www.w3.org/2000/svg';
const EMBERS = ['#ff4d1f', '#ffb38a', '#fff3e0'];

const svgEl = <K extends keyof SVGElementTagNameMap>(tag: K): SVGElementTagNameMap[K] => document.createElementNS(SVG_NS, tag);

function appendAbyssEyes(g: SVGGElement, x: number, y: number): void {
  const ring = svgEl('circle');
  ring.setAttribute('class', 'fracture__scorch');
  ring.setAttribute('cx', x.toFixed(1));
  ring.setAttribute('cy', y.toFixed(1));
  ring.setAttribute('r', '18');
  g.append(ring);
  for (const dx of [-8, 8]) {
    const eye = svgEl('ellipse');
    eye.setAttribute('class', 'fracture__abyss-eye');
    eye.setAttribute('cx', (x + dx).toFixed(1));
    eye.setAttribute('cy', (y - 3).toFixed(1));
    eye.setAttribute('rx', '3.5');
    eye.setAttribute('ry', '2');
    g.append(eye);
  }
}

function mount(ctx: LayerContext): LayerInstance {
  const reduced = ctx.motion.reduced;
  const root = document.createElement('div');
  root.className = 'wrath';
  root.dataset.layerModule = 'wrath';
  root.dataset.strikes = '0';
  root.dataset.fury = 'false';

  const fractures = svgEl('svg');
  fractures.setAttribute('class', 'fractures');
  fractures.setAttribute('aria-hidden', 'true');

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'strike';
  button.dataset.test = 'strike';
  button.setAttribute('aria-describedby', ctx.hintId);
  button.textContent = ctx.config.copy.showcase.strike ?? 'Strike';

  root.append(fractures, button);

  // Heat haze: a displacement filter on this section's heading, full motion only.
  const heading = ctx.section.querySelector('h2');
  let turbulence: SVGFETurbulenceElement | null = null;
  if (!reduced && heading) {
    const defs = svgEl('svg');
    defs.setAttribute('width', '0');
    defs.setAttribute('height', '0');
    defs.setAttribute('aria-hidden', 'true');
    defs.style.position = 'absolute';
    const filter = svgEl('filter');
    filter.id = 'wrath-haze-filter';
    turbulence = svgEl('feTurbulence');
    turbulence.setAttribute('type', 'fractalNoise');
    turbulence.setAttribute('baseFrequency', '0.01 0.04');
    turbulence.setAttribute('numOctaves', '1');
    turbulence.setAttribute('result', 'n');
    const disp = svgEl('feDisplacementMap');
    disp.setAttribute('in', 'SourceGraphic');
    disp.setAttribute('in2', 'n');
    disp.setAttribute('scale', '6');
    filter.append(turbulence, disp);
    defs.append(filter);
    root.append(defs);
    heading.classList.add('wrath-haze');
  }

  ctx.slot.append(root);

  const allow = createRateLimiter(MAX_STRIKES, WINDOW_MS);
  const live: Array<{ g: SVGGElement; tl: gsap.core.Timeline }> = [];
  let shake: gsap.core.Timeline | null = null;
  let strikes = 0;
  let furyTimer = 0;

  const accent = (): string => getComputedStyle(root).getPropertyValue('--s-accent').trim() || '#ff4d1f';

  const jolt = (): void => {
    if (reduced) return;
    shake?.kill();
    const tl = gsap.timeline({ onComplete: () => void gsap.set(ctx.frame, { clearProps: 'transform' }) });
    for (const s of shakeKeyframes(ctx.rng)) tl.to(ctx.frame, { x: s.x, y: s.y, duration: s.ms / 1000, ease: 'none' });
    shake = tl;
  };

  const drop = (f: { g: SVGGElement; tl: gsap.core.Timeline }): void => {
    f.tl.kill();
    f.g.remove();
    const i = live.indexOf(f);
    if (i >= 0) live.splice(i, 1);
  };

  const crack = (at: Point): void => {
    const rect = root.getBoundingClientRect();
    const localAt = { x: at.x - rect.left, y: at.y - rect.top };
    const f = fracturePath(ctx.rng, localAt, { width: rect.width, height: rect.height });
    const d = [f.main, ...f.branches].map(toD).join('');
    const g = svgEl('g');
    g.dataset.test = 'fracture';
    if (!reduced) appendAbyssEyes(g, localAt.x, localAt.y);
    const glow = svgEl('path');
    const core = svgEl('path');
    glow.setAttribute('class', 'fracture__glow');
    core.setAttribute('class', 'fracture__core');
    for (const p of [glow, core]) {
      p.setAttribute('d', d);
      p.setAttribute('pathLength', '1');
      p.setAttribute('stroke-dasharray', '1');
    }
    g.append(glow, core);
    fractures.append(g);

    const entry = { g, tl: gsap.timeline({ onComplete: () => drop(entry) }) };
    const strokes = [glow, core];
    entry.tl
      .fromTo(strokes, { strokeDashoffset: reduced ? 0 : 1 }, { strokeDashoffset: 0, duration: reduced ? 0.001 : DRAW_S, ease: 'power2.out' }, 0)
      .fromTo(strokes, { stroke: '#fff3e0' }, { stroke: accent(), duration: COOL_S * 0.4, ease: 'none' }, 0)
      .to(strokes, { stroke: '#2a2220', duration: COOL_S * 0.6, ease: 'none' }, COOL_S * 0.4)
      .to(g, { opacity: 0, duration: FADE_S, ease: 'none' }, COOL_S);
    live.push(entry);
    while (live.length > MAX_FRACTURES) drop(live[0]!);
  };

  const strike = (at: Point): void => {
    if (!allow(performance.now())) return;
    strikes += 1;
    root.dataset.strikes = String(strikes);
    jolt();
    crack(at);
    ctx.particles.burst({ x: at.x, y: at.y, count: 24, speed: 220, colors: EMBERS });
    ctx.atmosphere.pulse(0.12, at);
    ctx.audio.cue('strike');
    if (!reduced) {
      ctx.haunt?.spike(0.28);
      if (strikes % 3 === 0) {
        root.dataset.fury = 'true';
        window.clearTimeout(furyTimer);
        furyTimer = window.setTimeout(() => (root.dataset.fury = 'false'), 650);
        ctx.audio.cue('apparition');
        ctx.haunt?.spike(0.45, ctx.haunt?.omen(0) ?? 'IT SEES THROUGH THE CRACK');
      }
    }
  };

  const onClick = (e: MouseEvent): void => {
    if ((e.target as Element | null)?.closest('.strike')) {
      const r = root.getBoundingClientRect();
      strike({ x: r.left + r.width * (0.5 + (ctx.rng() - 0.5) * 0.2), y: r.top + r.height * (0.5 + (ctx.rng() - 0.5) * 0.2) });
    } else strike({ x: e.clientX, y: e.clientY });
  };
  root.addEventListener('click', onClick);

  return {
    enter() {},
    leave() {},
    update(_dt, time) {
      // The haze noise drifts slowly, so the heading wobbles without flashing.
      turbulence?.setAttribute('baseFrequency', `${(0.01 + 0.004 * Math.sin(time * 0.7)).toFixed(4)} ${(0.04 + 0.01 * Math.sin(time * 1.3)).toFixed(4)}`);
    },
    destroy() {
      window.clearTimeout(furyTimer);
      root.removeEventListener('click', onClick);
      shake?.kill();
      live.slice().forEach(drop);
      gsap.set(ctx.frame, { clearProps: 'transform' });
      heading?.classList.remove('wrath-haze');
      root.remove();
    },
  };
}

export default defineLayer({ id: 'wrath', mount });
