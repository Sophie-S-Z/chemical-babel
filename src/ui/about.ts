// about.ts: the About and limits panel (copy about-1 to about-6).
import { COPY } from './copy';
import { h, wrapNumbers } from './dom';

export function createAbout(): HTMLDetailsElement {
  const [a, rdkit, b, selfies, c] = COPY.about6;
  return h('details', { 'data-testid': 'about' }, h('summary', {}, h('h2', {}, 'About and limits')),
    ...COPY.about.map((t) => h('p', {}, ...wrapNumbers(t))),
    h('p', {}, a, h('a', { href: 'licenses/RDKit-LICENSE.txt' }, rdkit), b,
      h('a', { href: 'licenses/selfies-LICENSE.txt' }, selfies), c));
}
