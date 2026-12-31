// challenges.ts: the Challenges panel and the goal bar.
import { CHALLENGES } from '../challenges';
import type { Best } from '../state';
import { COPY } from './copy';
import { h } from './dom';

export const parText = (par: number | null): string => (par === null ? COPY.parNone : String(par));

export function createChallengesPanel(onStart: (id: string) => void) {
  const bestCells = new Map<string, HTMLElement>();
  const stateCells = new Map<string, HTMLElement>();
  const rows = new Map<string, HTMLElement>();
  // The count tells a reader whether the panel is worth opening, which is the whole job of a summary.
  const tally = h('span', { class: 'tally', 'data-testid': 'challenge-tally' });
  const root = h('details', { 'data-testid': 'challenges' },
    h('summary', {}, h('h2', {}, 'Challenges'), tally),
    h('ul', { class: 'challenges' }, ...CHALLENGES.map((c, i) => {
      const best = h('span');
      const state = h('span', { class: 'c-state' });
      bestCells.set(c.id, best);
      stateCells.set(c.id, state);
      const start = h('button', { type: 'button', 'aria-label': `${COPY.label.start}: ${c.name}` }, COPY.label.start);
      start.addEventListener('click', () => onStart(c.id));
      // "Par: 5." and "Best: none." each stay one run of text, because that is how FR-13 reads them.
      const row = h('li', { 'data-challenge': c.id },
        h('span', { class: 'c-no', 'aria-hidden': 'true' }, String(i + 1)),
        h('h3', {}, c.name),
        h('p', { class: 'c-goal' }, COPY.goalText[c.id] + '.'),
        h('p', { class: 'hint c-score' },
          h('span', {}, 'Par: ' + parText(c.par) + '.'),
          h('span', { class: 'c-best' }, 'Best: ', best, '.'),
          state),
        start);
      rows.set(c.id, row);
      return row;
    })));
  return {
    root,
    showBest(best: Best) {
      let solved = 0;
      for (const [id, cell] of bestCells) {
        const score = best[id];
        cell.textContent = score === undefined ? COPY.parNone : String(score);
        rows.get(id)!.toggleAttribute('data-solved', score !== undefined);
        if (score !== undefined) solved++;
      }
      tally.textContent = `${solved} of ${CHALLENGES.length} solved`;
    },
    // Which challenge is running now, so an open panel says where the visitor is.
    showActive(id: string | undefined) {
      for (const [key, row] of rows) {
        row.toggleAttribute('data-active', key === id);
        stateCells.get(key)!.textContent = key === id ? 'Running.' : '';
      }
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
