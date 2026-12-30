import { expect, it } from 'vitest';
import { WEIGHTS, drawDrugLike, isDrugLike } from '../../src/druglike';
import { read } from '../../src/space';
import { RDKit } from './engine';

it('WEIGHTS has 32 values with the sum 256', () => {
  expect(WEIGHTS.length).toBe(32);
  expect(WEIGHTS.reduce((a, b) => a + b, 0)).toBe(256);
});

it.each([
  ['0z3se6e9yl94yj5ynxjb', true],
  ['33kvjak3q2800fr5xz0g', true],
  ['2ypdlwavih8kjcei3ps6', true],
  ['039vlk15s1g6n784j02b', true],
  ['3b5js28xe57kfot9xlqv', true],
  ['284qbr3yzd6a5tf5ehr0', false],
  ['3bm135vway789uwy9cwz', false],
  ['2v7v996at19b3wtxvybw', false],
  ['0dhszwg9x29fljtesfbw', false],
])('isDrugLike(%s) is %s', (address, expected) => {
  expect(isDrugLike(RDKit, read(address))).toBe(expected);
});

it('10,000 calls of drawDrugLike give no null, and each result is drug-like', () => {
  for (let i = 0; i < 10000; i++) {
    const digits = drawDrugLike(RDKit, 500);
    expect(digits).not.toBeNull();
    expect(isDrugLike(RDKit, digits!)).toBe(true);
  }
});
