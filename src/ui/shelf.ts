// shelf.ts: the shelf card, the empty shelf, the shelf error, and the engine status line.
import type { Desc } from '../chem';
import type { Atom } from '../selfies';
import { ruleOfFiveText } from '../state';
import { composition, limitBar, LIMITS } from './charts';
import { COPY } from './copy';
import { h, wrapNumbers } from './dom';

export type EngineState = 'loading' | 'ready' | 'failed' | 'stopped';

export interface Shelf {
  root: HTMLElement;
  card: HTMLElement;
  errorRandom: HTMLButtonElement;
  copyLink: HTMLButtonElement;
  copySmiles: HTMLButtonElement;
  smilesText(): string;
  showText(address: string, smiles: string, heavyAtoms: number): void;
  showBody(smiles: string, desc: Desc | null, waiting: boolean, atoms: Atom[]): void;
  showError(): void;
}

// RDKit draws a black skeleton on one white rectangle, which fights a dark page. The drawing goes into
// an <img>, so it cannot read the page's variables: give the SVG its own, and let it answer the scheme
// itself. Element colours (red O, blue N) are untouched, because they carry meaning.
const THEME_SVG = "<style>:root{--k:#1b1b22}@media(prefers-color-scheme:dark){:root{--k:#e8e8f2}}</style>";
const themed = (svg: string): string =>
  svg.replace('fill:#FFFFFF', 'fill:none')          // the one background rectangle
     .replaceAll('#000000', 'var(--k)')             // the carbon skeleton and its labels
     .replace('<!-- END OF HEADER -->', '<!-- END OF HEADER -->' + THEME_SVG);

// Where a reader can take a molecule. Most shelves of the library exist nowhere, so a database link
// misses most of the time: MolView and CDK Depict draw any structure from its SMILES, so they answer
// for every shelf, and the note beside them says which is which.
// ChemSpider and ChEMBL were tested and left out. ChemSpider has no search a link can address at all.
// ChEMBL answers a molecule that does not exist with about 1,500 confident-looking hits, which is the
// one thing this app must never do. Every SMILES goes through encodeURIComponent: a raw '#' from a
// triple bond ends the URL, and the far end then draws a different, smaller molecule without saying so.
const DESTINATIONS: { name: string; testid: string; href: (d: Desc) => string }[] = [
  {
    name: 'MolView',
    testid: 'molview-link',
    href: (d) => 'https://molview.org/?q=' + encodeURIComponent(d.canonical),
  },
  {
    name: 'PubChem',
    testid: 'pubchem-link',
    href: (d) => 'https://pubchem.ncbi.nlm.nih.gov/#query=' + d.inchikey,
  },
  {
    name: 'CDK Depict',
    testid: 'depict-link',
    href: (d) => 'https://www.simolecule.com/cdkdepict/depict/cow/svg?smi='
      + encodeURIComponent(d.canonical) + '&w=-1&h=-1&abbr=on&zoom=1.6',
  },
];

export function createShelf(strip: HTMLOListElement): Shelf {
  const address = h('code', { 'data-testid': 'address' });
  // Only the characters that changed animate, so a shared link opens calmly and a draw reads as a roll.
  const setAddress = (next: string): void => {
    const prev = address.textContent ?? '';
    address.replaceChildren(...[...next].map((ch, i) => {
      const glyph = h('span', { class: 'glyph' }, ch);
      if (prev !== '' && prev[i] !== ch) {
        glyph.classList.add('roll');
        glyph.style.animationDelay = i * 14 + 'ms';
      }
      return glyph;
    }));
  };
  const copyLink = h('button', { type: 'button', 'data-testid': 'copy-link' }, COPY.label.copyLink);
  const smilesCode = h('code', { 'data-testid': 'smiles' });
  // The string is the thing a reader takes to another tool, so it gets its own copy button.
  const copySmiles = h('button', { type: 'button', 'data-testid': 'copy-smiles' }, COPY.label.copy);
  const smilesLine = h('div', { class: 'smiles' },
    h('p', { class: 'smiles-head' }, h('span', { class: 'label' }, 'SMILES'), copySmiles), smilesCode);
  const summary = h('p', { class: 'visually-hidden', 'aria-live': 'polite', 'data-testid': 'shelf-summary' });
  const drawing = h('img', { width: '320', height: '240', 'data-testid': 'drawing', alt: '' });
  const plate = h('div', { class: 'plate' }, drawing);
  let blobUrl = '';

  // The columns of the entry. The strip and the SMILES hold whatever the engine does, so they live in
  // the card itself; showBody fills the specimen, the register and the matter after them.
  const specimen = h('div', { class: 'specimen' });
  // The drawing is already an SVG in this page, so the download costs one attribute and no request.
  const download = h('a', { class: 'download', download: '', 'data-testid': 'download-svg' }, COPY.label.download);
  let current = '';
  const record = h('div', { class: 'record' });
  const after = h('div', { class: 'after' });
  const stripArea = h('div', { class: 'strip-area' },
    h('p', { class: 'strip-head' }, h('span', { class: 'label', id: 'tokens-label' }, 'Tokens'), h('span', { class: 'hint' }, COPY.tokensHint)),
    strip, smilesLine);

  // tabindex -1: after a Find or Go, focus moves to the card, so the result is in view.
  const card = h('section', { class: 'card', 'aria-label': 'Shelf', tabindex: '-1' },
    h('div', { class: 'shelf-head' }, h('p', {}, h('span', { class: 'label' }, 'Address'), address), copyLink),
    h('div', { class: 'entry' }, specimen, stripArea, record),
    after);

  // Not primary: the Random button of the controls stays the one primary action.
  const errorRandom = h('button', { type: 'button' }, COPY.label.random);
  const error = h('section', { class: 'card', 'data-testid': 'shelf-error' },
    h('p', {}, COPY.shelfError), h('div', {}, errorRandom));
  // One slot holds the card or the error, never both. shelf-summary stays, so its live region survives.
  const slot = h('div', {}, card);
  const fill = (next: HTMLElement) => { if (slot.firstChild !== next) slot.replaceChildren(next); };

  const props = (d: Desc) => {
    const values: Record<string, number> = {
      'Molecular weight': d.weight, cLogP: d.clogp, 'H-bond donors': d.donors, 'H-bond acceptors': d.acceptors,
    };
    const rows: [string, string][] = [
      ['Canonical SMILES', d.canonical],
      ['Molecular weight', d.weight.toFixed(1) + ' g/mol'],
      ['cLogP', d.clogp.toFixed(2)],
      ['TPSA', d.tpsa.toFixed(1) + ' Å²'],
      ['H-bond donors', String(d.donors)],
      ['H-bond acceptors', String(d.acceptors)],
      ['Rotatable bonds', String(d.rotatable)],
      ['Heavy atoms', String(d.heavyAtoms)],
      ['Rings', String(d.rings)],
      ['Rule of five', ruleOfFiveText(d.failed)],
    ];
    return h('table', { 'data-testid': 'props' },
      h('caption', { class: 'visually-hidden' }, 'Computed properties of this molecule'),
      h('tbody', {}, ...rows.map(([k, v]) => {
        const limit = LIMITS[k];
        const cell = h('td', {}, v);
        if (limit !== undefined) cell.append(limitBar(values[k], limit));
        return h('tr', limit === undefined ? {} : { 'data-limit': '' }, h('th', { scope: 'row' }, k), cell);
      })));
  };

  return {
    root: h('div', {}, slot, summary), card, errorRandom, copyLink, copySmiles,
    smilesText: () => smilesCode.textContent ?? '',
    showText(a, smiles, heavyAtoms) {
      fill(card);
      current = a;
      setAddress(a);
      smilesCode.textContent = smiles;
      smilesLine.hidden = smiles === '';
      summary.textContent = `Shelf ${a}. SMILES: ${smiles === '' ? 'none' : smiles}. Heavy atoms: ${heavyAtoms}.`;
    },
    // desc is null while the engine is not Ready, after a failed call, and for the empty shelf.
    // waiting is true only while the engine is not Ready, so the plate never contradicts the status line.
    showBody(smiles, desc, waiting, atoms) {
      if (blobUrl) URL.revokeObjectURL(blobUrl);
      blobUrl = '';
      record.replaceChildren();
      if (smiles === '') {
        specimen.replaceChildren();
        after.replaceChildren(h('p', { 'data-testid': 'empty-shelf' }, ...wrapNumbers(COPY.emptyShelf)));
        return;
      }
      const note = h('p', { class: 'hint', 'data-testid': 'valid-note' }, COPY.validNote);
      if (desc === null) {
        // The plate keeps the place of the drawing, so the entry does not jump when the engine is ready.
        // With the engine Ready and no description, FR-17 asks for the tokens and the SMILES alone.
        specimen.replaceChildren(
          ...(waiting ? [h('p', { class: 'plate waiting' }, COPY.drawingWaits)] : []), composition(atoms));
        after.replaceChildren(note);
        return;
      }
      blobUrl = URL.createObjectURL(new Blob([themed(desc.svg)], { type: 'image/svg+xml' }));
      drawing.src = blobUrl;
      drawing.alt = '2D drawing of ' + desc.canonical;
      const links = h('div', { class: 'links' },
        h('span', { class: 'label' }, 'Look this molecule up'),
        h('p', { class: 'link-row' }, ...DESTINATIONS.map((t) =>
          h('a', { href: t.href(desc), rel: 'noopener noreferrer', target: '_blank', 'data-testid': t.testid },
            t.name, h('span', { class: 'visually-hidden' }, ' (opens in a new tab)')))),
        h('p', { class: 'hint' }, COPY.linksNote));
      download.href = blobUrl;
      download.setAttribute('download', `chemical-babel-${current}.svg`);
      specimen.replaceChildren(plate, download, composition(atoms));
      record.replaceChildren(props(desc), h('p', { class: 'hint' }, COPY.limitNote));
      after.replaceChildren(links, note);
    },
    showError() {
      fill(error);
      summary.textContent = COPY.shelfError;
    },
  };
}

// The engine status line. onRetry runs for Try again (state Failed).
export function createEngineStatus(onRetry: () => void) {
  const line = h('p', { class: 'status', 'aria-live': 'polite', 'data-testid': 'engine-status' });
  return {
    line,
    show(state: EngineState) {
      if (state === 'ready') { line.replaceChildren(); return; }
      if (state === 'loading') { line.replaceChildren(COPY.engineLoading + ' ', h('progress', { 'aria-label': 'Engine download' })); return; }
      const failed = state === 'failed';
      const button = h('button', { type: 'button' }, failed ? COPY.label.tryAgain : COPY.label.reload);
      button.addEventListener('click', failed ? onRetry : () => location.reload());
      line.replaceChildren((failed ? COPY.engineFailed : COPY.engineStopped) + ' ', button);
    },
  };
}
