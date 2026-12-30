// challenges.ts: the six challenges. test(ctx, RDKit) -> boolean.
// ctx = { digits, facts, desc }. facts = graphFacts(decodeGraph(digits)). desc = describe(...) or null.
// c1 needs no engine. For c2 to c6, call test only when the engine is ready.
import type { MainModule } from '@rdkit/rdkit';
import type { Desc } from './chem';
import { isDrugLike } from './druglike';
import type { Facts } from './selfies';

export interface Ctx { digits: number[]; facts: Facts; desc: Desc | null }
export interface Challenge {
  id: string; name: string; start: string | null; par: number | null;
  test: (ctx: Ctx, RDKit: MainModule) => boolean;
}

const EMPTY = '27ze5m24y4v4psdvgl07';

export const CHALLENGES: Challenge[] = [
  { id: 'c1', name: 'Ten draws', start: null, par: null,
    test: (ctx) => ctx.facts.ringBonds >= 1 },
  { id: 'c2', name: 'Close a ring', start: EMPTY, par: 5,
    test: (ctx) => ctx.desc !== null && ctx.desc.rings >= 1 },
  { id: 'c3', name: 'Polar', start: EMPTY, par: 8,
    test: (ctx) => ctx.desc !== null && ctx.desc.tpsa >= 60 && ctx.desc.clogp <= -1 && ctx.desc.heavyAtoms >= 6 },
  { id: 'c4', name: 'Greasy', start: EMPTY, par: 10,
    test: (ctx) => ctx.desc !== null && ctx.desc.clogp >= 4 && ctx.desc.weight <= 200 },
  { id: 'c5', name: 'Drug-like', start: EMPTY, par: 12,
    test: (ctx, RDKit) => isDrugLike(RDKit, ctx.digits) },
  { id: 'c6', name: 'Paracetamol', start: EMPTY, par: 17,
    test: (ctx) => ctx.desc !== null && ctx.desc.inchikey === 'RZVAJINKPMORJF-UHFFFAOYSA-N' },
];

// Score of c2 to c6: the number of tokens that are not [nop] (digit 31).
export const tokensUsed = (digits: number[]): number => digits.filter((d) => d !== 31).length;
