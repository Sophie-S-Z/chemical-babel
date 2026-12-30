// Copies the RDKit.js files into public/. Run by the predev, prebuild, and pretest:e2e npm scripts.
import { cpSync, mkdirSync, readFileSync } from 'node:fs';

const version = JSON.parse(readFileSync('node_modules/@rdkit/rdkit/package.json', 'utf8')).version;
if (version !== '2026.9.2') throw new Error('Expected @rdkit/rdkit 2026.9.2, found ' + version);
const dir = 'public/rdkit/' + version + '/';
mkdirSync(dir, { recursive: true });
for (const f of ['RDKit_minimal.js', 'RDKit_minimal.wasm']) cpSync('node_modules/@rdkit/rdkit/dist/' + f, dir + f);
console.log('RDKit.js ' + version + ' copied to ' + dir);
