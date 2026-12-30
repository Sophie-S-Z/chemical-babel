// Loads RDKit.js one time for a test file that needs the engine.
import { createRequire } from 'node:module';
import type { MainModule } from '@rdkit/rdkit';

export const RDKit: MainModule = await createRequire(import.meta.url)('@rdkit/rdkit')();
