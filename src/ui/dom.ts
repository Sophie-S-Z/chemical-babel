// dom.ts: one element helper and the busy state. Strings become text nodes, never HTML.
import { COPY } from './copy';

export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K, attrs: Record<string, string> = {}, ...children: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  e.append(...children);
  return e;
}

// A long number such as 1,267,650,600 may wrap after a comma. <wbr> adds no text.
export const wrapNumbers = (text: string): (string | Node)[] =>
  text.split(/(?<=\d,)(?=\d)/).flatMap((part, i) => (i === 0 ? [part] : [h('wbr'), part]));

// Busy state of an action button (PRD section 5): aria-busy, disabled, label "Loading".
export function setBusy(button: HTMLButtonElement, label: string, busy: boolean): void {
  button.disabled = busy;
  button.setAttribute('aria-busy', String(busy));
  button.textContent = busy ? COPY.label.loading : label;
}
