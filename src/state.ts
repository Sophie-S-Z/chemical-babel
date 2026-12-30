// state.ts: URL fragment <-> { a, c }, the rule-of-five text, and the two localStorage keys.
const CHALLENGE = /^c[2-6]$/;

export interface Fragment { a?: string; c?: string }

// Reads the keys a and c. URLSearchParams decodes percent codes and returns the first value of a repeated key.
export function parseFragment(hash: string): Fragment {
  const params = new URLSearchParams(hash.startsWith('#') ? hash.slice(1) : hash);
  const out: Fragment = {};
  const a = (params.get('a') ?? '').trim().toLowerCase();
  if (a !== '') out.a = a;
  const c = (params.get('c') ?? '').trim().toLowerCase();
  if (CHALLENGE.test(c)) out.c = c;
  return out;
}

export function formatFragment({ a, c }: { a: string; c?: string }): string {
  return '#a=' + a + (c ? '&c=' + c : '');
}

// Rule-of-five text for the property table.
export function ruleOfFiveText(failed: string[]): string {
  if (failed.length === 0) return 'Passes';
  return failed.length + (failed.length === 1 ? ' violation: ' : ' violations: ') + failed.join(', ');
}

export type Mode = 'druglike' | 'any';
const MODE_KEY = 'chemical-babel.mode';
const BEST_KEY = 'chemical-babel.best';

export function loadMode(): Mode {
  try {
    return localStorage.getItem(MODE_KEY) === 'any' ? 'any' : 'druglike';
  } catch {
    return 'druglike';
  }
}
export function saveMode(mode: Mode): void {
  try { localStorage.setItem(MODE_KEY, mode); } catch { /* storage not available */ }
}

export type Best = Record<string, number>;
export function loadBest(): Best {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(BEST_KEY) ?? '{}');
    if (typeof v !== 'object' || v === null) return {};
    const out: Best = {};
    for (const [k, n] of Object.entries(v)) if (/^c[1-6]$/.test(k) && Number.isInteger(n) && n > 0) out[k] = n;
    return out;
  } catch {
    return {};
  }
}
export function saveBest(best: Best): void {
  try { localStorage.setItem(BEST_KEY, JSON.stringify(best)); } catch { /* storage not available */ }
}
