// tokens.ts: the token strip (20 buttons, one tab stop) and the token picker dialog.
import { NOP, TOKENS, LENGTH } from '../selfies';
import { COPY } from './copy';
import { h } from './dom';

const GROUPS: [string, string[]][] = [
  ['Carbon', ['[C]', '[=C]', '[#C]']],
  ['Nitrogen', ['[N]', '[=N]', '[#N]']],
  ['Oxygen', ['[O]', '[=O]']],
  ['Sulfur', ['[S]', '[=S]', '[#S]']],
  ['Phosphorus', ['[P]', '[=P]', '[#P]']],
  ['Boron', ['[B]', '[=B]', '[#B]']],
  ['Halogens', ['[F]', '[Cl]', '[Br]', '[I]']],
  ['Branches', ['[Branch1]', '[=Branch1]', '[#Branch1]', '[Branch2]', '[=Branch2]', '[#Branch2]']],
  ['Rings', ['[Ring1]', '[=Ring1]', '[Ring2]', '[=Ring2]']],
  ['No token', ['[nop]']],
];

// A token shows without its brackets, like a type sort: "=O", "nop". A branch or ring token shows its
// bond and kind above its index count: "=Branch" over "1". The aria-label keeps the exact token, and the
// visible text ("=Branch1") is part of it (WCAG 2.5.3).
// data-kind and data-el let the style sheet tint each atom with its colour in the drawing.
function paint(b: HTMLButtonElement, digit: number): void {
  const t = TOKENS[digit];
  const m = /^\[([=#]?)(Branch|Ring)(\d)\]$/.exec(t);
  const kind = digit === NOP ? 'nop' : m ? m[2].toLowerCase() : 'atom';
  if (m) b.replaceChildren(h('span', { class: 'kind' }, m[1] + m[2]), m[3]);
  else b.textContent = t.slice(1, -1);
  b.dataset.kind = kind;
  if (kind === 'atom') b.dataset.el = t.replace(/[[\]=#]/g, '');
  else delete b.dataset.el;
}

export interface TokenStrip {
  strip: HTMLOListElement;
  picker: HTMLDialogElement;
  show(digits: number[]): void;
}

// onPick(position, digit) runs after a selection in the picker.
export function createTokens(onPick: (position: number, digit: number) => void): TokenStrip {
  let digits: number[] = new Array(LENGTH).fill(NOP);
  let active = 0;        // position of the roving tab stop
  let editing = 0;       // position that the open picker changes

  const buttons = Array.from({ length: LENGTH }, (_, i) => {
    const b = h('button', { type: 'button', class: 'tile', tabindex: i === 0 ? '0' : '-1' });
    b.addEventListener('click', () => open(i));
    return b;
  });
  const strip = h('ol', { class: 'tokens', 'data-testid': 'tokens', 'aria-labelledby': 'tokens-label' },
    ...buttons.map((b) => h('li', {}, b)));
  strip.addEventListener('keydown', (e) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (step === 0) return;
    e.preventDefault();
    focusToken((active + step + LENGTH) % LENGTH);
  });

  const pick = new Map<number, HTMLButtonElement>();
  const close = h('button', { type: 'button', class: 'close' }, COPY.label.close);
  close.addEventListener('click', () => picker.close());
  const picker = h('dialog', { class: 'picker', 'data-testid': 'token-picker', 'aria-labelledby': 'picker-title' },
    h('div', { class: 'picker-head' }, h('h2', { id: 'picker-title' }), close),
    ...GROUPS.map(([label, tokens]) => {
      const id = 'group-' + label.toLowerCase().replace(' ', '-');
      return h('div', { class: 'group', role: 'group', 'aria-labelledby': id },
        h('h3', { id }, label),
        h('div', { class: 'tiles' }, ...tokens.map((t) => {
          const d = TOKENS.indexOf(t);
          const b = h('button', { type: 'button', class: 'tile', 'aria-label': t });
          paint(b, d);
          b.addEventListener('click', () => { picker.close(); onPick(editing, d); });
          pick.set(d, b);
          return b;
        })));
    }));
  picker.addEventListener('close', () => focusToken(editing));
  // The arrow keys, Home, and End move between the 32 tiles. Tab also reaches each tile.
  const tiles = [...pick.values()];
  picker.addEventListener('keydown', (e) => {
    const i = tiles.indexOf(document.activeElement as HTMLButtonElement);
    const moves: Record<string, number> = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: tiles.length - 1 };
    if (i < 0 || !(e.key in moves)) return;
    e.preventDefault();
    tiles[(moves[e.key] + tiles.length) % tiles.length].focus();
  });
  // A tap on the backdrop, outside the dialog box, closes the picker.
  picker.addEventListener('click', (e) => {
    const r = picker.getBoundingClientRect();
    if (e.target === picker && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) picker.close();
  });

  function focusToken(i: number): void {
    buttons[active].tabIndex = -1;
    active = i;
    buttons[i].tabIndex = 0;
    buttons[i].focus();
  }
  function open(i: number): void {
    editing = i;
    picker.querySelector('h2')!.textContent = `Change token ${i + 1}`;
    for (const [d, b] of pick) b.ariaCurrent = d === digits[i] ? 'true' : null;
    picker.showModal();
    pick.get(digits[i])!.focus();
  }

  return {
    strip, picker,
    show(next) {
      digits = next;
      next.forEach((d, i) => {
        paint(buttons[i], d);
        buttons[i].setAttribute('aria-label', `Token ${i + 1}: ${TOKENS[d]}. Change.`);
      });
    },
  };
}
