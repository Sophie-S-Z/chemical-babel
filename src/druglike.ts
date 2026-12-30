// druglike.ts: the drug-like predicate and the weighted draw.
import type { MainModule } from '@rdkit/rdkit';
import { decodeGraph, graphToSmiles, graphFacts, LENGTH, type Atom } from './selfies';

// The fields of mol.get_descriptors() that the app reads.
export interface Descriptors {
  amw: number; CrippenClogP: number; tpsa: number; lipinskiHBD: number; lipinskiHBA: number;
  NumRotatableBonds: number; NumHeavyAtoms: number; NumRings: number;
}

// Weight of each token digit in the drug-like draw. The sum is 256.
export const WEIGHTS = [100, 20, 3, 13, 10, 5, 3, 2, 3, 15, 15, 5, 36, 3, 3, 0,
                        8, 2, 0, 0, 0, 0, 0, 0, 0, 3, 2, 2, 0, 3, 0, 0];
const TABLE = new Uint8Array(256);
{ let k = 0; WEIGHTS.forEach((w, d) => { for (let i = 0; i < w; i++) TABLE[k++] = d; }); }

const DRUG_ELEMENTS = new Set(['C', 'N', 'O', 'S', 'F', 'Cl', 'Br']);
const KEKULE = JSON.stringify({ doIsomericSmiles: false, doKekule: true });

// Step 1, no RDKit: size, ring, elements.
export function passesGraphRules(atoms: Atom[]): boolean {
  const f = graphFacts(atoms);
  if (f.heavyAtoms < 10 || f.ringBonds < 1) return false;
  for (const el of f.elements) if (!DRUG_ELEMENTS.has(el)) return false;
  return true;
}

// Step 2, RDKit: normal valence states and zero Lipinski violations.
// d is the parsed result of mol.get_descriptors(). Returns the names of the failed rules.
export function failedRules(d: Pick<Descriptors, 'amw' | 'CrippenClogP' | 'lipinskiHBD' | 'lipinskiHBA'>): string[] {
  const failed: string[] = [];
  if (d.amw > 500) failed.push('weight above 500');
  if (d.CrippenClogP > 5) failed.push('cLogP above 5');
  if (d.lipinskiHBD > 5) failed.push('donors above 5');
  if (d.lipinskiHBA > 10) failed.push('acceptors above 10');
  return failed;
}
export function isDrugLike(RDKit: MainModule, digits: number[]): boolean {
  const atoms = decodeGraph(digits);
  if (!passesGraphRules(atoms)) return false;
  const mol = RDKit.get_mol(graphToSmiles(atoms));
  if (!mol) return false;
  try {
    if (mol.get_smiles(KEKULE).includes('[')) return false;
    return failedRules(JSON.parse(mol.get_descriptors())).length === 0;
  } finally {
    mol.delete();
  }
}

// Weighted draw. Returns 20 digits, or null after maxTries failures.
export function drawDrugLike(RDKit: MainModule, maxTries = 500): number[] | null {
  const bytes = new Uint8Array(LENGTH);
  for (let t = 0; t < maxTries; t++) {
    crypto.getRandomValues(bytes);
    const digits = Array.from(bytes, (b) => TABLE[b]);
    if (isDrugLike(RDKit, digits)) return digits;
  }
  return null;
}
