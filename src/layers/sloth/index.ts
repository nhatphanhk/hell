import { gsap } from 'gsap';
import { SplitText } from 'gsap/SplitText';
import { defineLayer, type LayerContext, type LayerInstance } from '../types.ts';
import './sloth.css';
import { FADE_IN_S, FORMATION, lamentStep, REST_SCALE, type Spring1, springStep } from './sloth.math.ts';

const SVG_NS = 'http://www.w3.org/2000/svg';

/** Six different ice outlines, as clip-path polygons. */
const CLIPS = [
  'polygon(50% 0, 100% 38%, 78% 100%, 18% 90%, 0 30%)',
  'polygon(30% 0, 90% 10%, 100% 70%, 45% 100%, 0 55%)',
  'polygon(55% 0, 100% 45%, 70% 100%, 10% 80%, 20% 20%)',
  'polygon(10% 15%, 70% 0, 100% 60%, 60% 100%, 0 75%)',
  'polygon(40% 0, 100% 25%, 85% 85%, 25% 100%, 0 40%)',
  'polygon(65% 0, 100% 55%, 55% 100%, 0 70%, 15% 10%)',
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

function buildEntombed(): SVGSVGElement {
  const svg = svgEl('svg', { class: 'sloth__entombed', viewBox: '0 0 240 160', 'aria-hidden': 'true', focusable: 'false' });
  svg.dataset.test = 'sloth-entombed';
  svg.append(
    svgEl('path', {
      class: 'entombed__body',
      d: 'M72 160 C74 114 90 96 104 90 C94 74 96 46 120 38 C144 46 146 74 136 90 C150 96 166 114 168 160 Z',
    }),
    svgEl('ellipse', { class: 'entombed__eye', cx: '112', cy: '64', rx: '3.5', ry: '2.2' }),
    svgEl('ellipse', { class: 'entombed__eye', cx: '128', cy: '64', rx: '3.5', ry: '2.2' }),
    svgEl('path', { class: 'entombed__crack', d: 'M18 28 L66 64 L52 94 M220 32 L176 74 L194 112' }),
  );
  return svg;
}

function mount(ctx: LayerContext): LayerInstance {
  const copy = ctx.config.copy.showcase;
  const reduced = ctx.motion.reduced;

  const root = el('div', 'sloth');
  root.dataset.layerModule = 'sloth';
  root.dataset.resting = 'false';
  root.dataset.creeping = 'false';

  const shardsBox = el('div', 'shards');
  shardsBox.setAttribute('aria-hidden', 'true');
  const shards = FORMATION.map((f, i) => {
    const node = el('div', 'shard');
    node.dataset.test = `shard-${i}`;
    node.style.width = `${f.size * 1.1}rem`;
    node.style.height = `${f.size * 1.9}rem`;
    node.style.clipPath = CLIPS[i] ?? '';
    shardsBox.append(node);
    return { node, x: { x: 0, v: 0 } as Spring1, y: { x: 0, v: 0 } as Spring1 };
  });

  const lament = el('p', 'lament');
  lament.dataset.test = 'lament';
  lament.setAttribute('aria-hidden', 'true');
  lament.textContent = copy.lament ?? '';

  const frostFrame = el('div', 'sloth__frost-frame');
  frostFrame.setAttribute('aria-hidden', 'true');

  const controls = el('div', 'sloth__controls');
  const rest = el('button', 'sloth__button');
  rest.type = 'button';
  rest.dataset.test = 'rest';
  rest.setAttribute('aria-describedby', ctx.hintId);
  const ascend = el('button', 'sloth__button');
  ascend.type = 'button';
  ascend.dataset.test = 'ascend';
  ascend.setAttribute('aria-describedby', ctx.hintId);
  ascend.textContent = copy.ascend ?? 'Ascend Back to Surface';
  controls.append(rest, ascend);

  root.append(buildEntombed(), lament, shardsBox, frostFrame, controls);
  ctx.slot.append(root);

  // Slow type: the heading, epigraph and body split into words (full motion only).
  let splits: SplitText[] = [];
  if (!reduced) {
    const targets = ctx.section.querySelectorAll<HTMLElement>('.layer__title, .layer__epigraph p, .layer__body');
    splits = Array.from(targets, (t) => SplitText.create(t, { type: 'words', wordsClass: 'sloth-word', aria: 'none' }));
  }
  const words = (): Element[] => splits.flatMap((s) => s.words);
  let fade: gsap.core.Tween | null = null;

  // Where the shards sit when nothing pulls them: centered on the stage.
  const place = (f: (typeof FORMATION)[number], i: number, x: number, y: number): void => {
    const s = shards[i];
    if (!s) return;
    // Individual properties, so the reduced-motion page has no inline transform.
    s.node.style.translate = `calc(-50% + ${x.toFixed(2)}px) calc(-50% + ${y.toFixed(2)}px)`;
    s.node.style.rotate = `${f.rot}deg`;
  };
  const home = (): void => {
    const r = root.getBoundingClientRect();
    FORMATION.forEach((f, i) => {
      const s = shards[i];
      if (!s) return;
      s.x = { x: f.x * r.width, v: 0 };
      s.y = { x: f.y * r.height, v: 0 };
      place(f, i, s.x.x, s.y.x);
    });
  };
  home();
  const onResize = (): void => {
    if (reduced) home();
  };
  window.addEventListener('resize', onResize);

  // Rest and Wake.
  let resting = false;
  const label = (): void => {
    rest.textContent = (resting ? copy.wake : copy.rest) ?? (resting ? 'Wake' : 'Rest');
    root.dataset.resting = String(resting);
  };
  label();

  const setResting = (next: boolean, cue: boolean): void => {
    if (next === resting) return;
    resting = next;
    ctx.time.setScale(next ? REST_SCALE : 1);
    label();
    if (cue) {
      ctx.audio.cue(next ? 'rest' : 'wake');
      if (!next && !reduced) {
        const b = root.getBoundingClientRect();
        ctx.particles.burst({ x: b.left + b.width / 2, y: b.top + b.height / 2, count: 20, speed: 140, colors: ['#dfe3ef', '#8fa8ff'] });
        ctx.audio.cue('glass');
      }
    }
  };

  const onRestClick = (): void => setResting(!resting, true);
  const onAscendClick = (): void => {
    // The 5 s climb must run at full speed, so Rest ends first.
    setResting(false, false);
    void ctx.navigation.ascend();
  };
  rest.addEventListener('click', onRestClick);
  ascend.addEventListener('click', onAscendClick);

  // Any scroll wakes the world. Programmatic moves of a few px do not count.
  let restY = window.scrollY;
  const onWheel = (): void => setResting(false, true);
  const onScroll = (): void => {
    if (!resting) restY = window.scrollY;
    else if (Math.abs(window.scrollY - restY) > 8) setResting(false, true);
  };
  window.addEventListener('wheel', onWheel, { passive: true });
  window.addEventListener('touchmove', onWheel, { passive: true });
  window.addEventListener('scroll', onScroll, { passive: true });
  rest.addEventListener('click', () => void (restY = window.scrollY));

  let lamentOpacity = 1;
  let creepSpiked = false;

  return {
    enter() {
      if (reduced) return;
      fade?.kill();
      const w = words();
      if (!w.length) return;
      // Words appear one after another; the last one finishes at 5 s.
      const each = FADE_IN_S * 0.4;
      ctx.gsap.add(() => {
        fade = gsap.fromTo(w, { opacity: 0 }, { opacity: 1, duration: FADE_IN_S - each, ease: 'power1.inOut', stagger: { amount: each } });
      });
    },
    leave() {
      fade?.kill();
      fade = null;
      if (!reduced) gsap.set(words(), { opacity: 1 });
      setResting(false, false);
      root.dataset.creeping = 'false';
      creepSpiked = false;
    },
    update(dt) {
      if (reduced) return;
      const r = root.getBoundingClientRect();
      if (r.width === 0) return;

      const touch = ctx.pointer.type === 'touch';
      const at = touch ? ctx.pointer.lastTap : ctx.pointer.x >= 0 ? ctx.pointer : null;
      const px = at ? Math.min(Math.max(at.x - (r.left + r.width / 2), -r.width / 2), r.width / 2) : 0;
      const py = at ? Math.min(Math.max(at.y - (r.top + r.height / 2), -r.height / 2), r.height / 2) : 0;
      FORMATION.forEach((f, i) => {
        const s = shards[i];
        if (!s) return;
        s.x = springStep(s.x, px + f.x * r.width, dt);
        s.y = springStep(s.y, py + f.y * r.height, dt);
        place(f, i, s.x.x, s.y.x);
      });

      const idle = ctx.pointer.idleMs();
      const creeping = resting || idle > 5500;
      if (root.dataset.creeping !== String(creeping)) root.dataset.creeping = String(creeping);
      if (creeping && !creepSpiked) {
        creepSpiked = true;
        ctx.haunt?.spike(0.35);
      } else if (!creeping) {
        creepSpiked = false;
      }

      const next = lamentStep(lamentOpacity, idle, dt);
      if (next !== lamentOpacity) {
        lamentOpacity = next;
        lament.style.opacity = next.toFixed(3);
      }
    },
    destroy() {
      fade?.kill();
      setResting(false, false);
      rest.removeEventListener('click', onRestClick);
      ascend.removeEventListener('click', onAscendClick);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('touchmove', onWheel);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      splits.forEach((s) => s.revert());
      root.remove();
    },
  };
}

export default defineLayer({ id: 'sloth', mount });
