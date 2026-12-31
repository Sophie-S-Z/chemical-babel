// about.ts: the About and limits panel (copy about-1 to about-6), and the licences of its parts.
import { COPY } from './copy';
import { h, wrapNumbers } from './dom';

// Each part this app ships, with the file that carries its licence. The two typefaces are here because
// the app serves them itself, and the Open Font Licence asks that the licence travel with the font.
const LICENCES: [string, string, string][] = [
  ['RDKit', 'BSD 3-Clause License', 'licenses/RDKit-LICENSE.txt'],
  ['selfies', 'Apache License 2.0', 'licenses/selfies-LICENSE.txt'],
  ['EB Garamond', 'SIL Open Font License 1.1', 'licenses/EBGaramond-OFL.txt'],
  ['IBM Plex Mono', 'SIL Open Font License 1.1', 'licenses/IBMPlexMono-OFL.txt'],
];

export function createAbout(): HTMLDetailsElement {
  const [a, rdkit, b, selfies, c] = COPY.about6;
  return h('details', { class: 'about', 'data-testid': 'about' }, h('summary', {}, h('h2', {}, 'About and limits')),
    h('div', { class: 'prose' },
      ...COPY.about.map((t) => h('p', {}, ...wrapNumbers(t))),
      h('p', {}, a, h('a', { href: 'licenses/RDKit-LICENSE.txt' }, rdkit), b,
        h('a', { href: 'licenses/selfies-LICENSE.txt' }, selfies), c)),
    h('div', { class: 'licences', 'data-testid': 'licences' },
      h('span', { class: 'label' }, 'Licences'),
      h('dl', {}, ...LICENCES.flatMap(([name, licence, href]) => [
        h('dt', {}, name),
        h('dd', {}, h('a', { href, rel: 'noopener' }, licence)),
      ]))));
}
