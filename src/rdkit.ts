// rdkit.ts: starts the engine worker one time, after first paint. A failed start permits Try again.
import type { Reply, Request } from './worker';

export interface Engine {
  // Resolves to the value of the call and to the engine state after it. A crashed worker gives the fallback.
  call<T>(request: Request, fallback: T): Promise<{ value: T; stopped: boolean }>;
}

let pending: Promise<Engine> | null = null;

export function loadRDKit(): Promise<Engine> {
  if (pending) return pending;
  pending = new Promise<Engine>((resolve, reject) => {
    const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    const waiting = new Map<number, (reply: Reply | null) => void>();   // null: the worker crashed
    let next = 0, ready = false, dead = false;

    const fail = () => {
      worker.terminate();
      dead = true;
      if (!ready) { pending = null; reject(new Error('RDKit worker did not start')); return; }
      for (const done of waiting.values()) done(null);
      waiting.clear();
    };
    worker.onerror = (e) => { e.preventDefault(); fail(); };
    worker.onmessage = (e: MessageEvent<Reply | 'ready' | 'failed'>) => {
      if (e.data === 'ready') { ready = true; resolve(engine); return; }
      if (e.data === 'failed') { fail(); return; }
      waiting.get(e.data.id)?.(e.data);
      waiting.delete(e.data.id);
    };

    const engine: Engine = {
      call: <T>(request: Request, fallback: T) => new Promise<{ value: T; stopped: boolean }>((done) => {
        // A worker that died with no call in flight would otherwise take this message and never
        // answer, and the page would keep the old drawing and properties under the new address.
        if (dead) { done({ value: fallback, stopped: true }); return; }
        const id = next++;
        waiting.set(id, (r) => done(r === null ? { value: fallback, stopped: true } : { value: r.value as T, stopped: r.stopped }));
        worker.postMessage({ ...request, id });
      }),
    };
  });
  return pending;
}
