import type { StopConfig } from '../config/schema.ts';
import { sectionTokensFor } from '../core/theme.ts';

const FOOTER_TEXT =
  "Built for the Kiro Halloween Hackathon. Epigraphs from Dante's Inferno, translated by Henry Wadsworth Longfellow (1867).";

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/** "666 m below the surface · 111 °C", or "At the surface · 0 m · 18 °C" for the Gate. */
export function readingText(stop: StopConfig): string {
  const depth = `${stop.depth.toLocaleString('en-US')} m`;
  return stop.order === 0
    ? `At the surface · ${depth} · ${stop.temperature} °C`
    : `${depth} below the surface · ${stop.temperature} °C`;
}

function epigraph(stop: StopConfig): HTMLQuoteElement {
  const quote = el('blockquote', stop.order === 0 ? 'gate__epigraph' : 'layer__epigraph');
  const p = el('p');
  stop.copy.epigraph.text.split(' / ').forEach((line, i) => {
    if (i > 0) p.append(document.createElement('br'));
    p.append(line);
  });
  const footer = el('footer');
  footer.append(el('cite', undefined, stop.copy.epigraph.source));
  quote.append(p, footer);
  return quote;
}

function applyTokens(node: HTMLElement, stop: StopConfig): void {
  for (const [name, value] of Object.entries(sectionTokensFor(stop))) node.style.setProperty(name, value);
}

function gate(stop: StopConfig): HTMLElement {
  const { copy } = stop;
  const show = (key: string): string => copy.showcase[key] ?? '';
  const section = el('section', 'gate');
  section.id = stop.id;
  section.dataset.stop = stop.id;
  section.setAttribute('aria-labelledby', `${stop.id}-title`);
  applyTokens(section, stop);

  const title = el('h1', 'gate__title', copy.title);
  title.id = `${stop.id}-title`;
  title.tabIndex = -1;

  const cta = el('a', 'gate__cta', show('cta'));
  cta.href = '#pride';

  const cue = el('div', 'gate__cue');
  cue.setAttribute('aria-hidden', 'true');
  cue.append(el('span', 'gate__cue-label', show('scrollCue')), el('span', 'gate__cue-line'));

  const ret = el('p', 'gate__return');
  ret.hidden = true;
  ret.append(show('returnLine'), ' ', el('cite', undefined, show('returnSource')));

  const hint = el('p', 'layer__hint', copy.instruction);
  hint.id = `${stop.id}-hint`;

  section.append(
    el('p', 'gate__subtitle', copy.kicker),
    title,
    el('p', 'layer__reading', readingText(stop)),
    epigraph(stop),
    el('p', 'gate__body', copy.body),
    cta,
    hint,
    cue,
    ret,
  );
  return section;
}

function layer(stop: StopConfig): HTMLElement {
  const { copy } = stop;
  const section = el('section', 'layer');
  section.id = stop.id;
  section.dataset.stop = stop.id;
  section.setAttribute('aria-labelledby', `${stop.id}-title`);
  applyTokens(section, stop);

  const stage = el('div', 'layer__stage');
  const frame = el('div', 'layer__frame');
  const header = el('header', 'layer__header');

  const title = el('h2', 'layer__title', copy.title);
  title.id = `${stop.id}-title`;
  title.tabIndex = -1;
  header.append(
    el('p', 'layer__kicker', copy.kicker),
    title,
    el('p', 'layer__reading', readingText(stop)),
    epigraph(stop),
    el('p', 'layer__body', copy.body),
  );

  const showcase = el('div', 'layer__showcase');
  showcase.dataset.slot = 'showcase';

  const hint = el('p', 'layer__hint', copy.instruction);
  hint.id = `${stop.id}-hint`;

  frame.append(header, showcase, hint);
  stage.append(frame);
  section.append(stage);
  return section;
}

/** Builds the Gate, the seven layer sections and the footer inside `root`. */
export function render(stops: readonly StopConfig[], root: HTMLElement = document.querySelector('main') as HTMLElement): void {
  const nodes = stops.map((s) => (s.order === 0 ? gate(s) : layer(s)));
  const footer = el('footer', 'site-footer', FOOTER_TEXT);
  root.replaceChildren(...nodes, footer);
}
