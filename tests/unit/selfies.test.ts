import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { TOKENS, decode, decodeGraph, encodeKekule } from '../../src/selfies';
import { read, search } from '../../src/space';
import { lines } from './fixtures';

describe('read vectors', () => {
  const rows = lines('read-vectors.txt');
  it('the fixture has 47 lines and 46 addresses', () => {
    expect(rows.length).toBe(47);
    expect(new Set(rows.map((r) => r[0])).size).toBe(46);
  });
  it.each(rows)('%s', (address, tokens, smiles) => {
    const digits = read(address);
    expect(digits.map((d) => TOKENS[d]).join('')).toBe(tokens);
    expect(decode(digits)).toBe(smiles === 'EMPTY' ? '' : smiles);
    expect(search(digits)).toBe(address);
  });
});

it('the 2,000 rows of decode.json match selfies 2.2.0', () => {
  const rows: [number[], string][] = JSON.parse(readFileSync(new URL('./fixtures/decode.json', import.meta.url), 'utf8'));
  expect(rows.length).toBe(2000);
  expect(rows[0][1]).toBe('P#B');
  for (const [digits, smiles] of rows) expect(decode(digits)).toBe(smiles);
});

it('decodeGraph of 20 times digit 0 has 20 atoms', () => {
  expect(decodeGraph(new Array(20).fill(0)).length).toBe(20);
});

it.each([
  ['CC(=O)O', [0, 0, 4, 0, 16, 9]],
  ['C1=CC=CC=C1', [0, 12, 0, 12, 0, 12, 1, 4]],
  ['C[N+](=O)[O-]', null],
  ['C.C', null],
  ['C1CC', null],
  ['C(', null],
  ['C=', null],
  ['', null],
])('encodeKekule(%j)', (smiles, expected) => {
  expect(encodeKekule(smiles)).toEqual(expected);
});
