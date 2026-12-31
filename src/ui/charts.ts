// charts.ts: the two figures of the record.
// Both read numbers the page already shows, so neither adds a claim. A chart that invented a value
// would break PRD section 9, which allows computed properties and no prediction.
import type { Atom } from '../selfies';
import { h } from './dom';

// The four Lipinski limits, exactly as druglike.ts failedRules tests them.
// The key is the row header of the property table, so a row finds its own limit.
export const LIMITS: Record<string, number> = {
  'Molecular weight': 500,
  cLogP: 5,
  'H-bond donors': 5,
  'H-bond acceptors': 10,
};

// A bar in a property row: how much of its limit this value uses.
// The bar is decoration. Its row already states the number and the Rule of five row states the verdict,
// so a reader who cannot see the bar loses nothing, and colour is never the only signal.
export function limitBar(value: number, limit: number): HTMLElement {
  const fill = h('span', { class: 'bar-fill' });
  // cLogP runs negative. The scale starts at zero, so a negative value reads as an empty bar.
  fill.style.inlineSize = (Math.max(0, Math.min(1, value / limit)) * 100).toFixed(1) + '%';
  return h('span', { class: 'bar' + (value > limit ? ' over' : ''), 'aria-hidden': 'true' }, fill);
}

// The order of the plate's own palette, so the bar reads left to right as carbon then heteroatoms.
const ORDER = ['C', 'N', 'O', 'S', 'P', 'B', 'F', 'Cl', 'Br', 'I'];

// What this shelf is made of. Counting atoms needs no engine, so this draws before the drawing does.
export function composition(atoms: Atom[]): HTMLElement {
  const counts = new Map<string, number>();
  for (const a of atoms) counts.set(a.el, (counts.get(a.el) ?? 0) + 1);
  const list = [...counts].sort((a, b) => ORDER.indexOf(a[0]) - ORDER.indexOf(b[0]));

  const bar = h('div', { class: 'stack', 'aria-hidden': 'true' });
  for (const [el, n] of list) {
    const part = h('span', { class: 'stack-part', 'data-el': el });
    part.style.inlineSize = ((n / atoms.length) * 100).toFixed(2) + '%';
    bar.append(part);
  }
  // The list is the data. A screen reader reads "C 8, N 1, O 2" and skips the bar above it.
  const legend = h('ul', { class: 'legend' },
    ...list.map(([el, n]) => h('li', { 'data-el': el },
      h('span', { class: 'legend-el' }, el), h('span', { class: 'legend-n' }, String(n)))));

  // The list is the data, so it takes the name of the figure. Only one composition is in the page at a
  // time, because showBody replaces the whole specimen, so a fixed id cannot collide.
  legend.setAttribute('aria-labelledby', 'atoms-label');
  return h('div', { class: 'composition', 'data-testid': 'composition' },
    h('span', { class: 'label', id: 'atoms-label' }, 'Atoms'), bar, legend);
}
