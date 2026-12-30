// worker.ts: runs RDKit.js off the main thread (PRD section 12, A-2 fallback; see DECISIONS.md).
import type { MainModule } from '@rdkit/rdkit';
import { CHALLENGES } from './challenges';
import { describe, type Desc } from './chem';
import { drawDrugLike } from './druglike';
import { engineStopped, safeCall } from './guard';
import { searchSmiles } from './search';
import { decodeGraph, graphFacts } from './selfies';

// challenge is c2 to c6, or absent. The worker runs its goal test after describe (render sequence, step 7).
export type Request =
  | { op: 'shelf'; smiles: string; digits: number[]; challenge?: string }
  | { op: 'search'; input: string }
  | { op: 'draw' };
export interface Reply { id: number; value: unknown; stopped: boolean }
export interface ShelfResult { desc: Desc | null; solved: boolean }

type Init = (options: { locateFile: (file: string) => string }) => Promise<MainModule>;
const scope = self as unknown as DedicatedWorkerGlobalScope;
// BASE_URL makes the app work at any path, so a GitHub Pages project site needs no code change.
const BASE = import.meta.env.BASE_URL + 'rdkit/2026.9.2/';
const onStop = () => {};   // each reply carries engineStopped()

// Each engine call goes through safeCall with the fallback of the FR-17 table.
function run(RDKit: MainModule, r: Request): unknown {
  if (r.op === 'search') return safeCall(() => searchSmiles(RDKit, r.input), { reason: 'engine' }, onStop);
  if (r.op === 'draw') return safeCall(() => drawDrugLike(RDKit, 500), null, onStop);
  const desc = safeCall(() => describe(RDKit, r.smiles), null, onStop);
  const c = CHALLENGES.find((x) => x.id === r.challenge);
  const ctx = { digits: r.digits, facts: graphFacts(decodeGraph(r.digits)), desc };
  const result: ShelfResult = { desc, solved: c !== undefined && safeCall(() => c.test(ctx, RDKit), false, onStop) };
  return result;
}

// RDKit_minimal.js is a classic script that defines the global initRDKitModule with var.
// A module worker has no importScripts, so the worker runs the script text with new Function.
// The policy permits it: RDKit.js needs 'unsafe-eval' in any case (PRD section 7).
async function start(): Promise<MainModule> {
  const response = await fetch(BASE + 'RDKit_minimal.js');
  if (!response.ok) throw new Error('RDKit script did not load');
  const init = new Function((await response.text()) + '\nreturn initRDKitModule;')() as Init;
  return init({ locateFile: (file) => BASE + file });
}

start().then(
  (RDKit) => {
    scope.onmessage = (e: MessageEvent<Request & { id: number }>) => {
      const reply: Reply = { id: e.data.id, value: run(RDKit, e.data), stopped: engineStopped() };
      scope.postMessage(reply);
    };
    scope.postMessage('ready');
  },
  () => scope.postMessage('failed'),
);
