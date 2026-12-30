import { describe, expect, it } from 'vitest';
import type { MainModule } from '@rdkit/rdkit';
import { searchSmiles, type SearchResult } from '../../src/search';
import { search } from '../../src/space';
import { RDKit } from './engine';
import { lines } from './fixtures';

const addressOf = (r: SearchResult): string => {
  if (!('digits' in r)) throw new Error('reason ' + r.reason);
  return search(r.digits);
};

describe('search vectors', () => {
  const rows = lines('search-vectors.txt');
  it('the fixture has 35 lines', () => expect(rows.length).toBe(35));
  it.each(rows)('%s', (input, expected) => {
    const r = searchSmiles(RDKit, input);
    if (expected.length === 20) expect(addressOf(r)).toBe(expected);
    else expect(r).toEqual({ reason: expected });
  });
});

it.each([
  ['2o123puahuhugfm1wqzw', ['CC(C)C1CCC(C)CC1O', 'OC1CC(C)CCC1C(C)C', 'C1(O)CC(C)CCC1C(C)C', 'CC1CCC(C(C)C)C(O)C1']],
  ['0z3se6e9yl94yj5ynxjb', ['CC(=O)Nc1ccc(O)cc1', 'c1cc(O)ccc1NC(C)=O', 'Oc1ccc(NC(=O)C)cc1']],
  ['212lasddjtfj4ihktkik', ['OCC(O)CO', 'C(O)(CO)CO']],
])('same-address set %s', (address, spellings) => {
  for (const s of spellings) expect(addressOf(searchSmiles(RDKit, s))).toBe(address);
});

describe('guard vectors', () => {
  it('more than 400 characters gives length with no engine call', () => {
    const throwing = { get_mol: () => { throw new Error('engine call'); } } as unknown as MainModule;
    expect(searchSmiles(throwing, 'C'.repeat(401))).toEqual({ reason: 'length' });
  });
  it.each([
    ['C'.repeat(21), 'length'],
    ['c1ccc2cc3ccccc3cc2c1CCCCCCCCCC', 'length'],
    ['[CH2]C', 'mismatch'],
    ['[CH3]', 'mismatch'],
  ])('%s gives %s', (input, reason) => {
    expect(searchSmiles(RDKit, input)).toEqual({ reason });
  });
  it('20 C atoms give 2v7v996at19b3wtxvybw', () => {
    expect(addressOf(searchSmiles(RDKit, 'C'.repeat(20)))).toBe('2v7v996at19b3wtxvybw');
  });
});
