import { readFileSync } from 'node:fs';

// Each non-empty line of a fixture file, split at single spaces.
export const lines = (name: string): string[][] =>
  readFileSync(new URL('./fixtures/' + name, import.meta.url), 'utf8').trim().split('\n').map((l) => l.split(' '));
