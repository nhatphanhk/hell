import './fallback.css';

const SVG = 'http://www.w3.org/2000/svg';
const POINTS = 7;

/** A seven-point star {7/2}: every second vertex of a heptagon, joined in one stroke. */
function starPath(radius: number): string {
  const at = (i: number): string => {
    const a = (((i * 2) % POINTS) / POINTS) * Math.PI * 2 - Math.PI / 2;
    return `${(50 + radius * Math.cos(a)).toFixed(2)} ${(50 + radius * Math.sin(a)).toFixed(2)}`;
  };
  return Array.from({ length: POINTS }, (_, i) => `${i ? 'L' : 'M'}${at(i)}`).join(' ') + ' Z';
}

/** The sealed-layer sigil: a ring and a seven-point star, plus "This layer is still sealed." (design 6.4). */
export function createSigil(): HTMLElement {
  const root = document.createElement('div');
  root.className = 'sigil';
  root.dataset.test = 'sigil';

  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('class', 'sigil__svg');
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const ring = document.createElementNS(SVG, 'circle');
  ring.setAttribute('cx', '50');
  ring.setAttribute('cy', '50');
  ring.setAttribute('r', '46');
  const star = document.createElementNS(SVG, 'path');
  star.setAttribute('d', starPath(40));
  svg.append(ring, star);

  const text = document.createElement('p');
  text.className = 'sigil__text';
  text.textContent = 'This layer is still sealed.';
  root.append(svg, text);
  return root;
}
