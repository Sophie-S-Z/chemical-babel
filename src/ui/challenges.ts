// challenges.ts: the Challenges panel and the goal bar.
import { CHALLENGES } from '../challenges';
import type { Best } from '../state';
import { COPY } from './copy';
import { h } from './dom';

export const parText = (par: number | null): string => (par === null ? COPY.parNone : String(par));

export function createChallengesPanel(onStart: (id: string) => void) {
  const bestCells = new Map<string, HTMLElement>();
  const root = h('details', { 'data-testid': 'challenges' }, h('summary', {}, h('h2', {}, 'Challenges')),
    h('ul', { class: 'challenges' }, ...CHALLENGES.map((c) => {
      const best = h('span');
      bestCells.set(c.id, best);
      const start = h('button', { type: 'button', 'aria-label': `${COPY.label.start}: ${c.name}` }, COPY.label.start);
      start.addEventListener('click', () => onStart(c.id));
      return h('li', { 'data-challenge': c.id },
        h('h3', {}, c.name),
        h('p', {}, COPY.goalText[c.id] + '.'),
        h('p', { class: 'hint' }, 'Par: ' + parText(c.par) + '. Best: ', best, '.'),
        start);
    })));
  return {
    root,
    showBest(best: Best) {
      for (const [id, cell] of bestCells) cell.textContent = best[id] === undefined ? COPY.parNone : String(best[id]);
    },
  };
}

export interface GoalView { name: string; text: string; state: 'open' | 'solved' | 'failed' }

export function createGoalBar(onClose: () => void, onRetry: () => void) {
  const title = h('h2', { id: 'goal-title' });
  const text = h('p', { 'aria-live': 'polite' });
  const retry = h('button', { type: 'button' }, COPY.label.tryAgain);
  const close = h('button', { type: 'button' }, COPY.label.close);
  retry.addEventListener('click', onRetry);
  close.addEventListener('click', onClose);
  const bar = h('section', { class: 'goal', 'data-testid': 'goal-bar', 'aria-labelledby': 'goal-title', tabindex: '-1' },
    title, text, h('div', { class: 'row' }, retry, close));
  const root = h('div', { class: 'goal-slot' });
  // The bar is sticky. Its height becomes the scroll padding of the page, so it never covers a focused element.
  new ResizeObserver(() => {
    document.documentElement.style.scrollPaddingTop = bar.offsetHeight ? bar.offsetHeight + 16 + 'px' : '';
  }).observe(bar);
  return {
    root,
    focus: () => bar.focus(),
    show(view: GoalView | null) {
      if (view === null) { bar.remove(); return; }
      title.textContent = 'Challenge: ' + view.name;
      text.textContent = view.text;
      bar.dataset.state = view.state;
      retry.hidden = view.state !== 'failed';
      if (!bar.isConnected) root.append(bar);
    },
  };
}
