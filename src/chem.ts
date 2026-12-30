// chem.ts: everything that needs RDKit.js for one shelf.
import type { MainModule } from '@rdkit/rdkit';
import { failedRules, type Descriptors } from './druglike';

export interface Desc {
  canonical: string; svg: string; inchikey: string;
  weight: number; clogp: number; tpsa: number; donors: number; acceptors: number;
  rotatable: number; heavyAtoms: number; rings: number; violations: number; failed: string[];
}

// smiles: output of decode(). Returns null for the empty molecule or if RDKit rejects the input.
export function describe(RDKit: MainModule, smiles: string, width = 320, height = 240): Desc | null {
  if (smiles === '') return null;
  const mol = RDKit.get_mol(smiles);
  if (!mol) return null;
  try {
    const d: Descriptors = JSON.parse(mol.get_descriptors());
    const failed = failedRules(d);
    return {
      canonical: mol.get_smiles(),
      svg: mol.get_svg(width, height),
      inchikey: RDKit.get_inchikey_for_inchi(mol.get_inchi()),
      weight: d.amw,
      clogp: d.CrippenClogP,
      tpsa: d.tpsa,
      donors: d.lipinskiHBD,
      acceptors: d.lipinskiHBA,
      rotatable: d.NumRotatableBonds,
      heavyAtoms: d.NumHeavyAtoms,
      rings: d.NumRings,
      violations: failed.length,
      failed,
    };
  } finally {
    mol.delete();
  }
}
