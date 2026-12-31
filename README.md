# Chemical Babel

A static web app that gives one address to each string of 20 SELFIES tokens: 32^20 = 1,267,650,600,228,229,401,496,703,205,376 strings. Each address shows one molecule with a 2D drawing and computed properties. All computation runs in the browser. The app has no backend, no accounts, and no paid service.

The specification is the PRD "Chemical Babel" plus the shared "Start here" tab. `DECISIONS.md` records each check and each decision. `DESIGN.md` gives the visual rules. `IDEAS.md` holds ideas outside the PRD.

## What a shelf gives you

- The address, the 20 tokens, and the SMILES. Press a token to change it and the address follows.
- A 2D drawing on a measured field, and a register of the computed properties. Four of those rows carry a bar of how much of its rule-of-five limit the value uses. A stacked bar gives the atoms.
- **Copy** the SMILES, **Copy link** to share the shelf, and **Download the drawing** as an SVG named for its shelf.
- Three places to take the molecule. **MolView** and **CDK Depict** draw any shelf of the library. **PubChem** has an entry only if a chemist has made that molecule, which for this library is rare.
- Six challenges, with par, your best, and a tally of how many you have solved.
- The whole record prints as one sheet.

## Requirements

- Node.js 22 or later, npm.
- Python 3 with `selfies==2.2.0`, only to make the decoder fixture again.

## Run

```bash
npm install
```

```bash
npm run dev
```

`npm run dev`, `npm run build`, and `npm run test:e2e` first copy RDKit.js from `node_modules` to `public/rdkit/2026.9.2/` (`scripts/copy-rdkit.mjs`). That folder is not in Git.

## Test

```bash
npm test
```

```bash
npm run test:e2e
```

- `npm test` runs the Vitest unit tests: the core vectors, the 47 read vectors, the 2,000 decoder rows, the 35 search vectors, the property vectors, and 10,000 Drug-like draws. It takes about 40 seconds.
- `npm run test:e2e` builds the app, starts `vite preview` on port 4173, and runs 81 Playwright tests in Chromium. On a new machine, run `npx playwright install chromium` first.
- Stop any running `vite preview` first. Outside CI, Playwright reuses a server that is already on port 4173, so a stale one would serve an old build.

To make the decoder fixture again:

```bash
python3 scripts/gen_fixtures.py tests/unit/fixtures/decode.json 2000
```

To make the social preview image again:

```bash
npx tsx scripts/make-og.ts
```

## Lint

`npm run build` type-checks first. `tsconfig.json` turns on `strict`, `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch` and `noImplicitOverride`, so unused code fails the build. There is no separate linter to keep up to date.

## Build

```bash
npm run build
```

The output is in `dist/`. The initial HTML, CSS, and JavaScript are about 13 kB gzip. The engine (2.4 MB gzip) loads after first paint in a Web Worker.

## Deploy

The app is a static site, so any static host serves it. Every asset path comes from `import.meta.env.BASE_URL`, so the app also works in a subfolder.

**GitHub Pages (free, no API key).** `.github/workflows/pages.yml` builds the app and publishes it on each push to `main`. It needs no token: GitHub Actions signs the deploy itself. Turn it on one time in the repository under Settings, Pages, Source: GitHub Actions. The workflow sets `BASE_PATH` to `/<repository>/`, which a project site needs, and rewrites `og:image` to the absolute deploy URL.

On a free GitHub account, Pages publishes only from a public repository. The app holds no secret: every byte of it is sent to each visitor anyway. For a private repository, Pages needs a paid plan, or use another host.

**Cloudflare Pages (free, needs an account).** `npm run deploy:preview` and `npm run deploy` use Wrangler. They need `npx wrangler login` and a Cloudflare account.

A host that sends no custom headers, such as GitHub Pages, gets the Content-Security-Policy from the `<meta>` element that the build puts in the page. A host that reads `public/_headers`, such as Cloudflare Pages, gets the same policy as a response header.

Production URL: **https://sophie-s-z.github.io/chemical-babel/**

It publishes on each push to `main`. Pages was turned on once under Settings, Pages, Source: GitHub Actions; a workflow cannot do that step itself, because the token Actions gives it may deploy to a Pages site but may not create one.

## Structure

- `src/core/babel-core.ts`: rank, unrank, the permutation, and the address codec (Start here, section 3).
- `src/space.ts`, `src/selfies.ts`: the space and the frozen SELFIES decoder. The READ path uses no RDKit.
- `src/search.ts`, `src/druglike.ts`, `src/chem.ts`, `src/challenges.ts`, `src/guard.ts`: engine code. It runs in the worker `src/worker.ts`.
- `src/rdkit.ts`: starts the worker and sends it calls.
- `src/main.ts`, `src/state.ts`, `src/ui/`, `src/style.css`: the page.

## Licence

The app code: MIT (default of PRD question Q-1, until the owner decides).

| Part | Licence | Text |
| --- | --- | --- |
| RDKit | BSD 3-Clause | `public/licenses/RDKit-LICENSE.txt` |
| selfies, which the decoder derives from | Apache 2.0 | `public/licenses/selfies-LICENSE.txt` |
| EB Garamond | SIL OFL 1.1 | `public/licenses/EBGaramond-OFL.txt` |
| IBM Plex Mono | SIL OFL 1.1 | `public/licenses/IBMPlexMono-OFL.txt` |

Both typefaces are self-hosted from `src/fonts/`, so the page fetches nothing from a third party.
