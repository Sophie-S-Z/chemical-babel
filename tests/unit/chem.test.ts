import { expect, it } from 'vitest';
import { describe as describeMol } from '../../src/chem';
import { failedRules } from '../../src/druglike';
import { decode } from '../../src/selfies';
import { read } from '../../src/space';
import { RDKit } from './engine';

// address, canonical, weight, cLogP, TPSA, donors, acceptors, rotatable, heavy atoms, rings, violations, InChIKey
it.each([
  ['3bm135vway789uwy9cwz', 'c1ccccc1', '78.1', '1.69', '0.0', 0, 0, 0, 6, 1, 0, 'UHOVQNZJYSORNB-UHFFFAOYSA-N'],
  ['0z3se6e9yl94yj5ynxjb', 'CC(=O)Nc1ccc(O)cc1', '151.2', '1.35', '49.3', 2, 3, 1, 11, 1, 0, 'RZVAJINKPMORJF-UHFFFAOYSA-N'],
  ['33kvjak3q2800fr5xz0g', 'CC(=O)Oc1ccccc1C(=O)O', '180.2', '1.31', '63.6', 1, 4, 2, 13, 1, 0, 'BSYNRYMUTXBXSQ-UHFFFAOYSA-N'],
  ['039vlk15s1g6n784j02b', 'OCC1OC(O)C(O)C(O)C1O', '180.2', '-3.22', '110.4', 5, 6, 1, 12, 1, 0, 'WQZGKKKJIJFFOK-UHFFFAOYSA-N'],
  ['2ypdlwavih8kjcei3ps6', 'Nc1ccc(S(N)(=O)=O)cc1', '172.2', '-0.08', '86.2', 4, 4, 1, 11, 1, 0, 'FDDDEECHVMSUSB-UHFFFAOYSA-N'],
  ['2v7v996at19b3wtxvybw', 'CCCCCCCCCCCCCCCCCCCC', '282.6', '8.05', '0.0', 0, 0, 17, 20, 0, 1, 'CBFCDTFDPHXCNY-UHFFFAOYSA-N'],
] as const)('describe(%s)', (address, canonical, weight, clogp, tpsa, donors, acceptors, rotatable, heavyAtoms, rings, violations, inchikey) => {
  const d = describeMol(RDKit, decode(read(address)))!;
  expect(d.canonical).toBe(canonical);
  expect(d.weight.toFixed(1)).toBe(weight);
  expect(d.clogp.toFixed(2)).toBe(clogp);
  expect(d.tpsa.toFixed(1)).toBe(tpsa);
  expect([d.donors, d.acceptors, d.rotatable, d.heavyAtoms, d.rings, d.violations]).toEqual([donors, acceptors, rotatable, heavyAtoms, rings, violations]);
  expect(d.inchikey).toBe(inchikey);
  expect(d.failed).toEqual(violations === 1 ? ['cLogP above 5'] : []);
  expect(d.svg.startsWith('<?xml') || d.svg.startsWith('<svg')).toBe(true);
});

it('failedRules names each rule in order', () => {
  expect(failedRules({ amw: 501, CrippenClogP: 5.1, lipinskiHBD: 6, lipinskiHBA: 11 }))
    .toEqual(['weight above 500', 'cLogP above 5', 'donors above 5', 'acceptors above 10']);
});

it('describe of the empty molecule is null', () => {
  expect(describeMol(RDKit, '')).toBeNull();
});
