// controls.ts: Random, the mode switch, the search field, and the address field.
import type { Mode } from '../state';
import { COPY } from './copy';
import { h } from './dom';

export interface Controls {
  root: HTMLElement;
  random: HTMLButtonElement;
  mode: HTMLFieldSetElement;
  searchInput: HTMLInputElement;
  searchButton: HTMLButtonElement;
  searchMessage: HTMLParagraphElement;
  addressInput: HTMLInputElement;
  goButton: HTMLButtonElement;
  addressMessage: HTMLParagraphElement;
}

// A text field with a visible label, a button, and a polite message line. Enter in the field presses the button.
function field(id: string, label: string, buttonLabel: string, buttonId: string, extra: Record<string, string>) {
  const input = h('input', { type: 'text', id, 'data-testid': id, autocapitalize: 'off', autocomplete: 'off', spellcheck: 'false', ...extra });
  const button = h('button', { type: 'button', 'data-testid': buttonId }, buttonLabel);
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !button.disabled) button.click(); });
  const row = h('div', { class: 'field' }, h('label', { for: id }, label), h('div', { class: 'row' }, input, button));
  return { row, input, button };
}

export function createControls(): Controls {
  const random = h('button', { type: 'button', class: 'primary', 'data-testid': 'random' }, COPY.label.random);
  const radio = (value: Mode, text: string) =>
    h('label', { class: 'radio' }, h('input', { type: 'radio', name: 'mode', value }), text);
  const mode = h('fieldset', { 'data-testid': 'mode' },
    h('legend', {}, 'Random mode'), radio('druglike', 'Drug-like'), radio('any', 'Any shelf'));

  const search = field('search-input', 'Find a molecule by SMILES', COPY.label.find, 'search-button',
    { placeholder: 'CC(=O)Oc1ccccc1C(=O)O', 'aria-describedby': 'search-hint' });
  const searchHint = h('p', { id: 'search-hint', class: 'hint', 'data-testid': 'search-hint' }, COPY.searchHint);
  const searchMessage = h('p', { class: 'message', 'aria-live': 'polite', 'data-testid': 'search-message' });

  const address = field('address-input', 'Go to an address', COPY.label.go, 'go-button', {});
  const addressMessage = h('p', { class: 'message', 'aria-live': 'polite', 'data-testid': 'address-message' });

  const root = h('section', { class: 'controls', 'aria-label': 'Controls' },
    h('div', { class: 'row' }, random, mode),
    h('div', { class: 'fields' },
      h('div', {}, search.row, searchHint, searchMessage),
      h('div', {}, address.row, addressMessage)));
  return {
    root, random, mode,
    searchInput: search.input, searchButton: search.button, searchMessage,
    addressInput: address.input, goButton: address.button, addressMessage,
  };
}

// While c1 is active the control shows Any shelf and is disabled. Otherwise it shows the saved mode.
export function showMode(mode: HTMLFieldSetElement, value: Mode, disabled: boolean): void {
  mode.disabled = disabled;
  for (const r of mode.querySelectorAll<HTMLInputElement>('input')) r.checked = r.value === value;
}
