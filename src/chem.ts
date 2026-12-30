// chem.ts: everything that needs RDKit.js for one shelf.
import type { MainModule } from '@rdkit/rdkit';
import { failedRules, type Descriptors } from './druglike';

export interface Desc {
  canonical: string; svg: string; inchikey: string;
  weight: number; clogp: number; tpsa: number; donors: number; acceptors: number;
  rotatable: number; heavyAtoms: number; rings: number; violations: number; failed: string[];
}

// RDKit scales a molecule to fill its canvas, so a three-atom ring was drawn as large as a
// thirteen-atom one and the bond lengths changed from shelf to shelf. A fixed bond length draws every
// molecule at one scale and shrinks only the ones too big for the canvas, which is most of them above
// about ten heavy atoms. The drawing is the only thing this affects: no address depends on it.
const BOND_LENGTH = 48;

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
      svg: mol.get_svg_with_highlights(JSON.stringify({ width, height, fixedBondLength: BOND_LENGTH })),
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
