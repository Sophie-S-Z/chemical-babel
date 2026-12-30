// search.ts: SMILES -> the canonical 20 digits of a molecule, or a reason code.
// RDKit is an initialized RDKit.js module (the object that initRDKitModule() resolves to).
import type { MainModule } from '@rdkit/rdkit';
import { encodeKekule, decode, NOP, LENGTH } from './selfies';

export type Reason = 'invalid' | 'fragments' | 'atoms' | 'length' | 'mismatch' | 'engine';
export type SearchResult = { digits: number[]; used: number; canonical: string } | { reason: Reason };

const CANON = JSON.stringify({ doIsomericSmiles: false });
const kekule = (root: number): string => JSON.stringify(
  root < 0 ? { doIsomericSmiles: false, doKekule: true }
           : { doIsomericSmiles: false, doKekule: true, rootedAtAtom: root });

// Canonical SMILES without stereo and isotopes, or null if RDKit rejects the input.
export function canonical(RDKit: MainModule, smiles: string): string | null {
  const mol = RDKit.get_mol(smiles);
  if (!mol) return null;
  const out = mol.get_smiles(CANON);
  mol.delete();
  return out === '' ? null : out;
}

// Returns { digits, used, canonical } or { reason }.
// reason: 'invalid' | 'fragments' | 'atoms' | 'length' | 'mismatch'
export function searchSmiles(RDKit: MainModule, input: string): SearchResult {
  if (input.trim().length > 400) return { reason: 'length' };   // a longer input can stop the engine
  let target = canonical(RDKit, input.trim());
  if (target !== null) target = canonical(RDKit, target);   // second pass removes explicit [H]
  if (target === null) return { reason: 'invalid' };
  if (target.includes('.')) return { reason: 'fragments' };
  const mol = RDKit.get_mol(target)!;         // atom order is now the canonical order
  try {
    const n = mol.get_num_atoms(true);
    let best: { digits: number[]; used: number; canonical: string } | null = null, fits = false;
    for (let root = -1; root < n; root++) {
      const digits = encodeKekule(mol.get_smiles(kekule(root)));
      if (digits === null) { if (root === -1) return { reason: 'atoms' }; continue; }
      if (root === -1 && n > LENGTH) return { reason: 'length' };   // more than 20 heavy atoms cannot fit
      if (digits.length > LENGTH) continue;
      fits = true;
      if (best !== null && digits.length >= best.used) continue;
      const padded = digits.concat(new Array<number>(LENGTH - digits.length).fill(NOP));
      if (canonical(RDKit, decode(padded)) !== target) continue;
      best = { digits: padded, used: digits.length, canonical: target };
    }
    return best ?? { reason: fits ? 'mismatch' : 'length' };
  } finally {
    mol.delete();
  }
}
