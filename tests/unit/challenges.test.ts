import { expect, it } from 'vitest';
import { CHALLENGES, tokensUsed, type Ctx } from '../../src/challenges';
import { describe as describeMol } from '../../src/chem';
import { decodeGraph, graphFacts, graphToSmiles } from '../../src/selfies';
import { read } from '../../src/space';
import { RDKit } from './engine';

const ctxOf = (address: string): Ctx => {
  const digits = read(address);
  const atoms = decodeGraph(digits);
  return { digits, facts: graphFacts(atoms), desc: describeMol(RDKit, graphToSmiles(atoms)) };
};

const SOLUTIONS: Record<string, string> = {
  c1: '2kyb6blm55i8wuxkh10v',
  c2: '2kyb6blm55i8wuxkh10v',
  c3: '212lasddjtfj4ihktkik',
  c4: '0ytpi80zr5rfieeagewv',
  c5: '3b5js28xe57kfot9xlqv',
  c6: '0z3se6e9yl94yj5ynxjb',
};

it.each(CHALLENGES.map((c) => [c.id, c] as const))('%s is true on its solution and false on the empty shelf', (id, c) => {
  expect(c.test(ctxOf(SOLUTIONS[id]), RDKit)).toBe(true);
  expect(c.test(ctxOf('27ze5m24y4v4psdvgl07'), RDKit)).toBe(false);
});

it('tokensUsed of each reference solution of c2 to c6 equals its par', () => {
  for (const c of CHALLENGES.slice(1)) expect(tokensUsed(read(SOLUTIONS[c.id]))).toBe(c.par);
});
