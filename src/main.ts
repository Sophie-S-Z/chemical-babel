// main.ts: the entry. It parses the URL fragment, renders the shelf, and wires the events (PRD section 7).
import './style.css';
import type { MainModule } from '@rdkit/rdkit';
import { CHALLENGES, tokensUsed, type Challenge } from './challenges';
import { loadRDKit, type Engine } from './rdkit';
import type { SearchResult } from './search';
import { decodeGraph, graphFacts, graphToSmiles, type Facts } from './selfies';
import { random, read, search } from './space';
import { formatFragment, loadBest, loadMode, parseFragment, saveBest, saveMode, type Mode } from './state';
import { createAbout } from './ui/about';
import { createChallengesPanel, createGoalBar, parText } from './ui/challenges';
import { createControls, showMode } from './ui/controls';
import { COPY } from './ui/copy';
import { h, setBusy, wrapNumbers } from './ui/dom';
import { createEngineStatus, createShelf, type EngineState } from './ui/shelf';
import { createTokens } from './ui/tokens';
import type { Request, ShelfResult } from './worker';

const START = '0z3se6e9yl94yj5ynxjb';        // paracetamol (FR-2)

let engine: EngineState = 'loading';
let rdkit: Engine | null = null;
let engineLoad: Promise<void> | null = null;
let mode: Mode = loadMode();
const best = loadBest();
let challenge: string | undefined;            // c2 to c6: the fragment key c is the only state
let c1: { n: number; state: 'open' | 'solved' | 'failed' } | null = null;   // in memory only
let shelf: { address: string; digits: number[]; facts: Facts } | null = null;
let renders = 0;                              // render counter (render sequence, step 8)
let renderedHash = '';
let errorHash = '';                           // the fragment whose invalid address is in the address field

const byId = (id: string): Challenge => CHALLENGES.find((c) => c.id === id)!;

// ----- UI -----
const controls = createControls();
const tokens = createTokens((position, digit) => {
  if (!shelf) return;
  const next = shelf.digits.slice();
  next[position] = digit;
  navigate(search(next));
});
const view = createShelf(tokens.strip);
const status = createEngineStatus(() => void startEngine());
status.show(engine);
const goal = createGoalBar(onClose, () => { if (c1) c1 = { n: 0, state: 'open' }; showGoal(); });
const panel = createChallengesPanel(onStart);
panel.showBest(best);

document.getElementById('app')!.append(
  h('header', {}, h('h1', {}, h('span', { class: 'mark', 'aria-hidden': 'true' }), 'Chemical Babel'),
    h('p', { 'data-testid': 'lede' }, ...wrapNumbers(COPY.lede))),
  h('main', {}, controls.root, goal.root, status.line, view.root, panel.root, createAbout()),
  tokens.picker,
);

// ----- Engine -----
function startEngine(): Promise<void> {
  engine = 'loading';
  status.show(engine);
  engineLoad = loadRDKit().then(
    (e) => { rdkit = e; engine = 'ready'; status.show(engine); render(); },
    () => { engine = 'failed'; status.show(engine); },
  );
  return engineLoad;
}

// One engine call. A call that threw in the worker stops the engine (FR-17).
async function engineCall<T>(request: Request, fallback: T): Promise<T> {
  if (engine !== 'ready') return fallback;
  const r = await rdkit!.call(request, fallback);
  if (r.stopped && engine === 'ready') {
    engine = 'stopped';
    status.show(engine);
  }
  return r.value;
}

// Runs an action that needs the engine. While the engine loads, the button is busy and the action waits.
// The result is never dropped: step 8 of the render sequence discards a stale shelf render, not an
// action that the visitor asked for. FR-8 and FR-10 each end in a shelf or a message.
async function withEngine<T>(button: HTMLButtonElement, label: string, request: Request, fallback: T): Promise<T> {
  if (engine === 'loading') {
    setBusy(button, label, true);
    await (engineLoad ?? startEngine());
    setBusy(button, label, false);
  }
  return engineCall(request, fallback);
}

// ----- Render sequence -----
function render(fromRandom = false): void {
  const id = ++renders;
  const f = parseFragment(location.hash);
  challenge = f.c;
  if (challenge) c1 = null;                   // at most one challenge is active
  let address = f.a;
  if (address === undefined) {
    address = challenge ? byId(challenge).start! : START;
    history.replaceState(null, '', formatFragment({ a: address, c: challenge }));
  }
  renderedHash = location.hash;
  showMode(controls.mode, c1 ? 'any' : mode, c1 !== null);

  let digits: number[];
  try {
    digits = read(address);
  } catch {
    shelf = null;
    // The visitor can correct the address in the field. A later render of the same fragment keeps their text.
    if (errorHash !== location.hash) controls.addressInput.value = address;
    errorHash = location.hash;
    view.showError();
    showGoal();
    return;
  }
  errorHash = '';
  if (address !== shelf?.address) {
    controls.searchMessage.textContent = '';
    controls.addressMessage.textContent = '';
  }
  const atoms = decodeGraph(digits);
  const smiles = graphToSmiles(atoms);
  const facts = graphFacts(atoms);
  shelf = { address, digits, facts };
  view.showText(address, smiles, facts.heavyAtoms);
  tokens.show(digits);

  if (c1 && fromRandom && c1.state === 'open') {
    c1.n++;
    // c1 reads only facts, so it needs no engine.
    if (byId('c1').test({ digits, facts, desc: null }, undefined as unknown as MainModule)) {
      c1.state = 'solved';
      recordBest('c1', c1.n);
    } else if (c1.n === 10) c1.state = 'failed';
  }
  showGoal();

  // With the engine Ready, the old drawing stays until the new one comes, so the card does not flash.
  if (engine !== 'ready') { view.showBody(smiles, null, true, atoms); return; }
  const fallback: ShelfResult = { desc: null, solved: false };
  void engineCall({ op: 'shelf', smiles, digits, challenge }, fallback).then((r) => {
    if (id !== renders) return;               // the visitor went to a different shelf
    view.showBody(smiles, r.desc, false, atoms);
    showGoal(r.solved);
  });
}

// The goal bar. solved is the result of the goal test of c2 to c6 for the current shelf.
function showGoal(solved = false): void {
  // The panel marks a challenge as running exactly when the goal bar is on the page. Marking one that
  // has no bar would tell a visitor they are in a challenge they have no way to close.
  panel.showActive(c1 ? 'c1' : challenge && shelf ? challenge : undefined);
  if (c1) {
    const text = c1.state === 'open' ? COPY.c1Open(c1.n) : c1.state === 'solved' ? COPY.c1Solved(c1.n) : COPY.goalFailed;
    goal.show({ name: byId('c1').name, text, state: c1.state });
    return;
  }
  if (!challenge || !shelf) { goal.show(null); return; }
  const c = byId(challenge);
  const score = tokensUsed(shelf.digits), par = parText(c.par);
  if (solved) recordBest(c.id, score);
  goal.show({
    name: c.name,
    text: solved ? COPY.goalSolved(score, par) : COPY.goalOpen(COPY.goalText[c.id], score, par),
    state: solved ? 'solved' : 'open',
  });
}

function recordBest(id: string, score: number): void {
  if (best[id] !== undefined && best[id] <= score) return;
  best[id] = score;
  saveBest(best);
  panel.showBest(best);
}

// A discrete navigation: a new history entry that keeps the active challenge c2 to c6.
function navigate(address: string, fromRandom = false): void {
  history.pushState(null, '', formatFragment({ a: address, c: challenge }));
  render(fromRandom);
}

// After Find or Go, focus moves to the shelf card. The card scrolls into view, and the move is the feedback
// when the result is the shelf on screen.
function showResult(address: string): void {
  navigate(address);
  view.card.focus();
}

// ----- Actions -----
async function onRandom(button: HTMLButtonElement): Promise<void> {
  const anyShelf = () => c1 !== null || mode === 'any';   // c1 uses the mode Any shelf (FR-13)
  if (anyShelf()) { navigate(random(), true); return; }
  const digits = await withEngine<number[] | null>(button, COPY.label.random, { op: 'draw' }, null);
  // The visitor can start c1 or select Any shelf during the wait. The mode at the end decides.
  navigate(digits && !anyShelf() ? search(digits) : random(), true);
}

async function onFind(): Promise<void> {
  const input = controls.searchInput.value;
  controls.searchMessage.textContent = '';
  const r = await withEngine<SearchResult>(controls.searchButton, COPY.label.find, { op: 'search', input }, { reason: 'engine' });
  if ('digits' in r) showResult(search(r.digits));
  else controls.searchMessage.textContent = COPY.search[r.reason];
}

function onGo(): void {
  const address = controls.addressInput.value.trim().toLowerCase();
  try {
    read(address);
  } catch {
    controls.addressMessage.textContent = COPY.addressError;
    return;
  }
  controls.addressMessage.textContent = '';
  showResult(address);
}

function onStart(id: string): void {
  if (id === 'c1') {
    // Start on c1 removes the key c first. The current shelf and address stay.
    if (challenge) history.replaceState(null, '', formatFragment({ a: parseFragment(location.hash).a! }));
    c1 = { n: 0, state: 'open' };
  } else {
    c1 = null;
    history.pushState(null, '', formatFragment({ a: byId(id).start!, c: id }));
  }
  render();
  goal.focus();
}

function onClose(): void {
  if (c1) c1 = null;
  else if (shelf) history.replaceState(null, '', formatFragment({ a: shelf.address }));
  render();
  controls.random.focus();                   // the focused Close button is now hidden
}

// One copy routine for both buttons: write the text, say so on the button, put the label back.
const copyTimers = new WeakMap<HTMLButtonElement, number>();
async function copyTo(button: HTMLButtonElement, text: string, done: string, label: string): Promise<void> {
  // A page served over plain http has no clipboard. Saying so beats a button that does nothing.
  let said = done;
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    said = COPY.label.copyFailed;
  }
  button.textContent = said;
  clearTimeout(copyTimers.get(button));
  copyTimers.set(button, window.setTimeout(() => { button.textContent = label; }, 2000));
}

controls.random.addEventListener('click', () => void onRandom(controls.random));
view.errorRandom.addEventListener('click', () => void onRandom(view.errorRandom));
controls.searchButton.addEventListener('click', () => void onFind());
controls.goButton.addEventListener('click', onGo);
view.copyLink.addEventListener('click', () =>
  void copyTo(view.copyLink, location.href, COPY.label.linkCopied, COPY.label.copyLink));
view.copySmiles.addEventListener('click', () =>
  void copyTo(view.copySmiles, view.smilesText(), COPY.label.copied, COPY.label.copy));
controls.mode.addEventListener('change', (e) => {
  mode = (e.target as HTMLInputElement).value as Mode;
  saveMode(mode);
});
// Whatever is stuck to the top of the window must not cover an element that takes focus. Which element
// is sticky changes at 900 px, so measure the one whose computed position actually says so.
const sticky = [controls.root, controls.root.firstElementChild as HTMLElement];
function setScrollPadding(): void {
  let top = 0;
  for (const el of sticky) if (getComputedStyle(el).position === 'sticky') top = Math.max(top, el.offsetHeight);
  document.documentElement.style.scrollPaddingTop = top ? top + 16 + 'px' : '';
}
for (const el of sticky) new ResizeObserver(setScrollPadding).observe(el);
addEventListener('resize', setScrollPadding);
setScrollPadding();

// Back and Forward fire popstate and hashchange. Render one time for each new fragment.
const onNavigation = () => { if (location.hash !== renderedHash) render(); };
addEventListener('hashchange', onNavigation);
addEventListener('popstate', onNavigation);

render();
requestAnimationFrame(() => setTimeout(() => { if (!engineLoad) void startEngine(); }, 0));
