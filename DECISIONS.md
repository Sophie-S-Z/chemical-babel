# Decisions

Each entry gives the decision or check and its result. Dates are 2026-12-30 unless stated.

## Build set-up

- The scaffold is written by hand. The result is the same as `npm create vite@latest -- --template vanilla-ts` without the template demo files, which the app would delete.
- Tool versions, all pinned exactly: `typescript` 7.0.2, `vite` 8.3.8, `vitest` 5.1.1, `@playwright/test` 1.63.0, `wrangler` 4.177.0, `tsx`, and `@rdkit/rdkit` 2026.9.2.
- `wrangler` is 4.177.0, not the 4.166.0 that the PRD checked. 4.166.0 pulls in a `ws` version with a denial-of-service advisory (GHSA-37g9-w4hg-h9qr) through `miniflare`. 4.177.0 is the fix that npm names, is the same major version, and is a development dependency only, used for the optional Cloudflare deploy. `npm audit` then reported no vulnerability. Nothing that an address depends on changed.
- `ws` is pinned to 8.23.4 by an `overrides` entry. Four denial-of-service advisories landed against the 8.23.1 that `miniflare` pins, and 4.177.0 is still the newest `wrangler` there is, so no version of it clears them. npm names 8.23.4 as the fix, it is a patch of the same minor, and nothing else in the tree uses `ws`. Removing `wrangler` would also have worked, but the shared spec names Cloudflare Pages as the host, so the capability stays. Checked after: `wrangler --version` still answers 4.177.0, `npm ci` from the lockfile installs 91 packages, and `npm audit` finds nothing.
- `npm install vitest@5.1.1` fails on npm 10.9.9 with "Cannot read properties of null (reading 'edgesOut')", a bug in the peer-set resolver of npm. `npm install -D --save-exact --legacy-peer-deps vitest@5.1.1` installs the same version and works. Every other package installs normally.
- `@playwright/test` is pinned to 1.63.0, which matches the Chromium build installed on the build machine. A different version needs `npx playwright install chromium`.
- `dist/rdkit/2026.9.2/RDKit_minimal.wasm` has 7,394,153 bytes, as the PRD states.

## Hosting without an API key (owner request)

The owner asked for a host that costs nothing and needs no API key. The choice is **GitHub Pages through GitHub Actions**.

- `.github/workflows/pages.yml` builds and publishes on each push to `main`. It needs no secret and no token: Actions signs the deploy with its own OpenID Connect identity. The owner turns it on one time under Settings, Pages, Source: GitHub Actions.
- On a free GitHub account, Pages publishes only from a public repository. That costs nothing here: the app is a static page with no secret, and each visitor receives all of it anyway. A private repository would need a paid plan.
- A project site lives at `/<repository>/`, so the workflow sets `BASE_PATH`. `vite.config.ts` reads it into `base`, and every asset path in the app comes from `import.meta.env.BASE_URL`: the RDKit folder in `src/worker.ts`, and the links in `index.html`, which Vite rewrites. The hexagon in `src/style.css` is an inline data URI, so it needs no path at all.
- GitHub Pages sends no custom headers, so `public/_headers` does nothing there. The build plugin `csp-meta` puts the same policy in the page as a `<meta>` element, which is the policy on such a host. `public/_headers` stays for Cloudflare Pages.
- Checked twice against a plain static server with no custom headers, serving `BASE_PATH=/chemical-babel/ npm run build` at that subpath, which is what GitHub Pages does:
  - The engine started, the paracetamol shelf showed each property value, Random opened a new shelf, and the browser logged no error and no failed request.
  - Flows F-1, F-3, F-4, F-5 and F-6 ran end to end: search found benzene, a token change made phenol, the Challenges panel started "Close a ring", and Go opened the ring address, where the goal bar read "Solved with 5 tokens. Par: 5." No request left the app origin, so FR-16 holds under a subpath too.
- Cloudflare Pages stays supported (`npm run deploy`), but it needs a Cloudflare account and `wrangler login`.
- Claude Artifacts was considered and rejected: its pages run under a policy that blocks `eval`, and RDKit.js needs `'unsafe-eval'`. A blocked resource fails with no message on the page, and a private artifact cannot be opened for a check, so the failure could not be ruled out.

## Assumption checks (PRD section 12)

| ID | Result |
| --- | --- |
| A-1 | Passed. Under the section 7 policy the drawing appears in well under a second, and the console has no Content-Security-Policy message. |
| A-2 | The engine runs in a Web Worker. Details below. |
| A-3 | Passed on 2026-11-23. `https://pubchem.ncbi.nlm.nih.gov/#query=RZVAJINKPMORJF-UHFFFAOYSA-N` opened in headless Chromium and the page listed acetaminophen and paracetamol. The fallback format `/compound/<InChIKey>` also works. The app keeps the `#query=` format. |
| A-4 | Not done. It needs a Cloudflare preview URL, which is an owner task. It does not apply to GitHub Pages, which serves `.wasm` as `application/wasm` and compresses it. |
| A-5 | Passed in Firefox 155.0 and WebKit 26.6 (the engine of Safari), on this build. Details below. A check on a real Safari device is still useful. |
| A-6 | No check necessary. The app shows no `chi` field. |
| A-7 | The RDKit licence came from `https://raw.githubusercontent.com/rdkit/rdkit/master/license.txt` (HTTP 200, 1,580 bytes, BSD 3-Clause). The selfies licence came from `selfies-2.2.0.dist-info/LICENSE` of the installed wheel (11,542 bytes, Apache 2.0). The owner must still confirm the licence duties of section 6. |
| A-8, A-9 | Need USER-TEST 2 and USER-TEST 3. |

## A-2: the engine runs in a Web Worker

On the main thread, starting RDKit.js blocked the page for about 1.1 s on a throttled phone, and Lighthouse Performance was 52 with a Total Blocking Time of 1,130 ms against a limit of 200 ms. With the engine blocked, Performance was 100. Measured call times all passed their limits (median of 20 calls in Chromium with CPU throttling 4x): `read` plus `decode` 0.25 ms, `describe` 13.7 ms, `drawDrugLike` 5.1 ms, `searchSmiles` 9.6 ms for aspirin and 69 ms for a chain of 400 C atoms. Only the one-time start was the problem, so the A-2 fallback applies.

- `src/worker.ts` is the worker. Vite bundles it as a module worker (`worker.format: 'es'`), so it uses the same `chem.ts`, `search.ts`, `druglike.ts`, `challenges.ts` and `guard.ts` as the unit tests. The PRD names a classic worker at `public/rdkit-worker.js`; a file in `public/` cannot import those modules and would need a second copy of that code.
- A module worker has no `importScripts`. The worker fetches `RDKit_minimal.js` and runs the text with `new Function`. The policy permits it, because RDKit.js needs `'unsafe-eval'` in any case. The policy text did not change.
- A first try used a classic worker (`worker.format: 'iife'`) with `importScripts`. The build worked, but the Vite dev server serves a classic worker with ES `import` lines, and the engine did not start under `npm run dev`. The module worker works under `npm run dev`, `npm run preview`, and the build.
- The worker has three messages: `shelf` (`describe`, plus the goal test of the active challenge c2 to c6), `search` (`searchSmiles`), and `draw` (`drawDrugLike`).
- Each call goes through `safeCall` with the fallbacks of the FR-17 table. Each answer reports whether the engine stopped; the page then shows copy `engine-stopped` and makes no more calls. If the worker crashes, each open call gets its fallback and the state becomes Stopped.
- Render sequence step 8: each `shelf` answer carries the render number, and the page discards an answer for an old render.
- The goal test of c1 stays on the main thread. It reads only `graphFacts`.

## A-5 and T-19: Firefox and WebKit

The 77 Playwright tests run in Chromium, as Start here section 2 requires. The other two engines were checked separately, against the same build and the same Content-Security-Policy header.

- The paracetamol shelf gives every value of the property vectors, byte for byte, in both engines and equal to each other: canonical SMILES, 151.2 g/mol, 1.35, 49.3, 2, 3, 1, 11, 1, Passes, and the PubChem link ending in RZVAJINKPMORJF-UHFFFAOYSA-N. The drawing decodes at 320 by 240.
- The visual system works in both: `oklch()` with a variable lightness resolves to the same computed colours (each element keeps its own hue), `.radio:has(input:checked)` marks the selected mode, and the `.mark` hexagon, a CSS mask over an inline data URI, paints the same 248 pixels in each.
- The DOM rules hold: no `goal-bar` without a challenge and one with it, reading "Solved with 5 tokens. Par: 5."; no `shelf-error` on a valid shelf and one on an invalid address. Random opens a new shelf, the picker opens with its 32 token tiles, and Escape closes it.
- Console: WebKit reports nothing at all. Firefox reports one warning for each page that starts the engine, from the RDKit WebAssembly build: "The WebAssembly exception handling 'try' instruction is deprecated". Neither engine reports a Content-Security-Policy message, which also confirms A-1 on both.
- The one visible difference is cosmetic: WebKit wraps the row header "Molecular weight" onto two lines where Firefox keeps it on one, so the page is 22 px taller.

## Design and user-experience decisions

`DESIGN.md` holds the visual rules. The decisions behind them:

- The token tiles take the element hues of the RDKit drawing, so a token and its atom match. The interface itself keeps one accent colour.
- Below 600 px the drawing comes first in the card. A review found that on a 390 px phone the result of Random was below the fold, so pressing Random gave almost no visible feedback.
- The picker shows each group label beside its tiles, so all 32 tiles fit a phone screen. Before that it opened scrolled past Carbon, because focus starts on the current token, which is `[nop]` on an empty shelf.
- The indeterminate `<progress>` element animates in Chromium even under `prefers-reduced-motion: reduce`. PRD section 9 says the app has no animation, so the bar is a static track.
- A `ResizeObserver` sets `scroll-padding-top` from the measured height of whatever is stuck to the top of the window, so it never covers an element that takes focus. A fixed value was too small for the tallest goal text at 320 px.
- After a successful Find or Go, focus moves to the shelf card. Searching for the molecule already on screen otherwise looked like nothing had happened.
- An empty Find focuses the field and sends nothing, except that with the engine Failed or Stopped FR-10 still shows its message.
- An invalid address from the URL appears in the address field, so the visitor can correct it. A later render of the same fragment keeps what they have typed.
- `shelf-error` and the goal bar leave the DOM when they do not apply, which is what "replaces the shelf card" and "shown only when a challenge is active" say.

## Frozen-code fidelity

The source was rewritten after the first copy was lost, so the frozen modules were compared with the reference code line by line, not only by their test vectors. Each app module and each PRD code block was put through esbuild, which removes the TypeScript annotations exactly and prints both sides the same way, and then compared.

Every reference line of `core/babel-core.ts` (Start here section 3) and of `space.ts`, `search.ts`, `druglike.ts`, `chem.ts`, `state.ts`, `challenges.ts` and `guard.ts` (PRD section 8) was present, with no logic change.

`chem.ts` has since diverged by one line, on purpose: it asks RDKit for the drawing at a fixed bond length rather than fitting each molecule to the canvas. "One scale for every drawing" below gives the reason and the measurements. Nothing else changed, and no address depends on the drawing.

`selfies.ts` differs on three lines, and the difference is a type narrowing only: `INFO` holds a union, so the atom branch binds `const a = t as AtomInfo` and then reads `a.order`, `a.cap` and `a.el` where the reference reads `t.order`, `t.cap` and `t.el`. `a` is `t`. Nothing an address depends on changed, which the 47 read vectors, the 2,000 decoder rows and the 35 search vectors confirm from the other direction.

## Lint

The project has no separate linter. `npm run build` runs `tsc --noEmit` first, and `tsconfig.json` turns on `strict`, `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch` and `noImplicitOverride`. That catches dead code and unused values on each build and in CI, and it adds no dependency to keep up to date.

## Browser support

Start here, section 4 asks that a browser without `BigInt` show one sentence and nothing else. Checked by deleting `BigInt` before the page loads: `public/compat.js`, a classic script, un-hides the notice, the module bundle fails on its BigInt literals as expected, and `#app` stays empty.

## Checks on the repository itself

- A fresh `git clone` of the repository, then `npm ci`, `npm run build` and `npm test`: all pass, with 152 of 152 unit tests. This is the path that CI takes, so the committed lock file and the ignore rules are complete.
- `npm audit`: no vulnerability.

## Tests

- 152 Vitest unit tests: the core vectors and both property tests, the 10 space vectors, the 47 read vectors, the 2,000 rows of `decode.json`, the encoder vectors, the fragment and rule-of-five vectors, the guard test, the 35 search vectors with the same-address sets and guard vectors, the `isDrugLike` vectors, 10,000 `drawDrugLike` calls, the property vectors, and the challenge tests.
- 77 Playwright tests in Chromium, one file for each flow F-1 to F-7 plus the same-origin test.
- Three test faults found on the first run, all in the tests and not in the app:
  1. An init script cannot observe `document.documentElement`, which is still null at that moment. The FR-1 timing test now observes `document`.
  2. The challenge panel helper clicked the `<summary>` unconditionally, which closed a panel that was already open. It now opens the panel only when it is shut.
  3. The c1 goal-bar assertion used the capitalised goal text of the Challenges panel. The `goal-open` copy of c1 is its own line in section 5, with a lowercase "find".
- A fifth fault appeared only when the machine was loaded: two tests timed out waiting for the engine at 15 s. Measured on an idle machine the engine is ready in about 1 s, and with four pages at once in under 2 s, so this was contention from other browsers, not a defect. `ENGINE_TIMEOUT` is now 30 s, which keeps the suite reliable on a shared CI runner and still fails a genuinely broken engine.
- A fourth fault appeared only on a later run: the c1 test pressed Random once and expected "Draws used: 1 of 10". About 9 % of uniform shelves hold a ring, so that draw can solve c1 at once and the bar then reads "Ring found in 1 draws." The test now accepts either line. The app was right both times.
- `page.goto` to the URL the page already shows does not reload it, so the two share tests now open the copied link on a fresh page, which is what a receiver does.

## Review of the rebuilt source

An independent review read the whole source against the PRD. It reported the frozen code, the copy, the Blob URL and listener lifetimes, the worker protocol and the GitHub Pages path as clean, and it confirmed the fidelity result above from its own comparison. It found three defects, each now fixed and each checked by hand afterwards:

1. `withEngine` discarded the result of Random and of Find when the shelf address changed while the engine was still loading. Step 8 of the render sequence discards a stale shelf render; it does not cancel an action the visitor asked for, and FR-8 and FR-10 each end in a shelf or a message. The guard is gone, so an action always finishes. The rule that protects challenge c1 stays: Random reads the mode again after the wait. Checked with the engine delayed by 3 s: Find for `c1ccccc1` opens the benzene shelf even after a token change during the wait.
2. An empty Find focused the field and sent nothing. FR-10 names no empty-input case, and `searchSmiles` answers `invalid` for empty text, so the app now shows copy `search-invalid`. The field's placeholder is italic, which was the real cause of the confusion that first prompted the special case.
3. With the engine Ready and `describe` returning `null`, the shelf showed the plate text "The drawing and the properties need the chemistry engine." while the status line was empty, so the two contradicted each other. The plate now appears only while the engine is not Ready. With the engine Ready the shelf shows the address, the tokens and the SMILES, as the FR-17 table asks. Checked by making `get_mol` return `null` for one molecule.

## The visual design (owner request)

The owner asked for a premium, modern, futuristic interface and named motion, glass and texture. The result is `DESIGN.md`'s "deep field": a drifting three-light field with a fine grain, glass panels, element-coloured token tiles, and one signature movement, the address resolving glyph by glyph.

Three rules of the written spec are overridden, on the owner's instruction:

1. PRD section 9, "The app has no animation." The app now has a motion system of two durations and one curve, on `transform` and `opacity` only. It is wholly inside `@media (prefers-reduced-motion: no-preference)`. Checked: under `reduce`, `document.getAnimations()` is empty and two frames a second apart are byte-identical; by default the field drifts and the drawing settles.
2. FR-5, the drawing "on a white panel". The drawing now answers the colour scheme, because a white rectangle in a dark page is a defect, not a feature. Light mode keeps the near-white plate that chemists expect. Element colours are untouched.
3. The favicon and the two `theme-color` elements differ from the frozen T-1 blocks, as recorded below.

What did not change: the system font stack, one accent colour, sentence case, one primary action, the 720 px column, same-origin assets only (the grain is an inline data URI, so the app still fetches nothing from a third party), and every copy string.

Measured after the redesign: axe-core finds 0 violations across the same 14 states, Lighthouse mobile gives 100 Performance, 100 Accessibility and 100 Best Practices on two runs, the 77 Playwright tests pass, and no viewport from 320 px to 1280 px scrolls sideways.

Mobbin was not used: its MCP server requires a paid plan, and the owner asked for a free build.

### What an independent audit of the two refactors found

A separate pass over the working tree, after the redesign and the layout restructure, reported five defects. Four were real and are fixed. Each was reproduced here before the fix and checked after it.

- **A focused shelf landed under the sticky bar.** Press Go while scrolled down, and the browser scrolls the card to the top of the window, where the control bar covers the address and Copy link. The mechanism meant to prevent this measured the **goal bar**, which the restructure had stopped making sticky; the element that is actually sticky is the control bar. With no challenge running the padding was `auto`, so there was none at all, which is why it was easy to miss. The observer now measures whichever element's computed position says `sticky`, which differs by breakpoint. Measured after: the shelf head lands at 139 px against a bar ending at 123 px on a laptop, and at 83 px against 67 px on a phone. A test pins it.
- **The panel claimed a challenge was running when no goal bar existed.** On a valid `c` with an invalid `a` the app shows the error and no bar, so there is no Close button. My new "Running." marker then told the visitor they were in a challenge with no way out. My first fix put the bar back, and the test suite caught that: PRD section 8 says in as many words that this case shows `shelf-error` **and no goal bar**. The spec was right and the fix was wrong. The panel now marks a challenge exactly when the bar is on the page.
- **Two live regions could not announce.** `.status:empty` was `display: none`, so the engine status line left the accessibility tree whenever it was empty, and the one message a screen-reader user most needs, that the engine stopped, arrived in a region that was not there a moment earlier. It now keeps its place with no height. The goal bar had the same shape of fault: its text was set before the bar joined the page. It joins first now.
- **A failure stopped looking like one.** The redesign dropped the error card's border along with every other card border, and this file still claimed the distinction was there. The error now takes a heavy rule in red ink and full-strength text, and the engine's failed line is full strength again.
- **A worker that dies with no call in flight.** `fail()` terminated the worker and left `pending` holding it, so the next call would post to a dead worker and never settle, leaving the previous molecule's drawing under the new address. A `dead` flag now answers such a call at once with its fallback and `stopped: true`. This one is a code fix and a reasoned one: I could not kill an idle worker from the page to reproduce it, and I am not claiming otherwise.

Two reported items were checked and **not** changed. The audit put `--paper` at `#f5f5f9`; painting it to a canvas gives `#f2f4f7`, and averaging a bare patch of the live page gives `#f0f2f5` with the grain over it. The `theme-color` meta now carries the painted values, measured rather than guessed. Four documentation lines that had gone stale are corrected above.

The same pass enumerated every selector in the stylesheet against the live DOM in six states and found **no orphan CSS**, which an independent check here agreed with.

### The panels, and two things that were added and one that was refused

The owner asked for the Challenges and About panels to be brought up to the rest of the page, and for anything else worth doing.

- **Challenges** became a numbered register with a tally in its summary, a check mark on a solved row, and the word "Running." on the active one. The first attempt marked the running row with a coloured left border. That is on the owner's own list of generic marks, and I had already refused the same device for the failed shelf earlier in this project, so it went. The row now takes the ink rule and says the state in a word, which also stops the state being carried by colour alone.
- **About** sets its prose in two columns from 1080 px and ends with a register of all four licences. The two typefaces are named there now. The Open Font Licence asks that the licence travel with the font, and naming them costs nothing.
- **Copy** on the SMILES line and **Download the drawing** were added. The drawing is already an SVG in the page, so the download is one attribute and no request, and the saved file keeps its own `prefers-color-scheme` rule.
- **Printing** was added, because the concept is a printed register and a shelf should come off a printer as a sheet.

**Single-letter keyboard shortcuts were refused.** An `r` for Random and a `/` for the search field would suit this app, which is pressed over and over. WCAG 2.1.4 is a Level A criterion: a shortcut made of letter keys alone has to be switchable, remappable, or live only while its control has focus. Adding a preference to turn them off is more surface than the shortcut is worth, and a modifier key version collides with the browser. So there are none.

### A target-size fault that predates this work

Measuring every interactive target at four widths found two links overlapping at 390 px: the two licence links inside the About prose, whose 41 px hit areas met when the paragraph wrapped. The cause was a blanket `padding-block` on every `a`. A link inside a sentence is exempt from the target-size rule (WCAG 2.5.8, inline exception), and padding one is what created the overlap. The padding now applies to standalone links only. Checked again at 320, 390, 768 and 1280 px with every panel open: no target under 44 px, and no two targets overlapping.

### The links, and the two that were refused

The owner reported that the molecules the app draws are usually not in PubChem. That is right and it is structural: the library holds every string of 20 tokens, so almost every shelf is a molecule nobody has made. One database link was never going to be enough.

Candidates were checked in a browser against three molecules: paracetamol, an invented structure (`B[PH](=S)c1cc(O)ccc1NC(C)=O`), and acetonitrile for its triple bond.

- **MolView** (`?q=<SMILES>`) renders the invented molecule in 2D and 3D exactly as it renders paracetamol. It is the one destination that answers for every shelf, so it leads.
- **CDK Depict** returns a real SVG for all four test molecules, the triple bond and a stereo slash included.
- **PubChem** stays. Its host answered this container with a 503 and a captcha, which is an address-reputation matter rather than a fault of the link, so the link is unchanged and unverified from here.
- **ChemSpider is out.** It has no search a link can address at all. Every documented form loads an empty search page and drops the query, which lives only in a client-side store.
- **ChEMBL is out,** and this one matters. Asked for the invented molecule, it reported 1,492 compounds, 705 targets and 39,000 assays, and offered an unrelated hydrazide as the top hit. It matches the InChIKey as text. A page that answers a molecule that does not exist with 1,492 confident hits is the exact failure this app exists to avoid.

One claim from that research was wrong and the check caught it: percent-encoding was reported to fix a triple bond, and a first run showed `?q=CC%23N` landing on MolView's default page. A second run with a longer wait showed the title settling to `CC#N`, so the first reading was a race against the page, not a fault. Encoding is correct; the raw form truncates `CC#N` to `CC` and draws ethane in silence. An end-to-end test now pins the encoded form on `B#B`.

### The scrolling, and what it actually was

The owner said they had to scroll on every draw to reach the other buttons. Measured at four window sizes, the page was **1616 px tall at 1280, 1440, 1512 and 1920 px wide**: identical, because a 720 px column ignores the width it is given. The plate ended at 999 px and the register at 1163 px, so on a 1920 x 980 desktop neither was on screen.

Two changes, both measured:

- **The entry became a grid** whose columns are the specimen, the strip and the register, rather than blocks stacked above one another. Three columns from 1080 px, two from 880 px, one below that.
- **The controls became a bar fixed to the top of the window** from 900 px up, so Random, Find and Go stay in reach whatever the page does. Below 900 px only its first row sticks, because a bar holding two labelled fields would take a fifth of a phone screen.

The page went from 1616 px to **1126 px**. The plate and the register are on screen from 1280 x 720; at 1512 x 860 the links are too; at 1920 x 980 nothing needs scrolling. This overrides the Start here rule of a single 720 px column, on the owner's report that the column was the problem.

Two faults found and fixed while doing it: the search hint, which I had taken out of flow, was struck through by the bar's own rule; and the plate fell below the phone fold until the title band and the spacing above it were tightened. Removing the old phone reordering took a `display: contents` chain out of the stylesheet, since the grid now gives the plate first place on a phone by source order.

### The second redesign: a printed chemical register

The owner judged the first redesign generic, and it was. Measured against the common marks of a machine-made page, it had four of them: a drifting violet glow behind the hero, glass panels, a card around every region, and a violet accent. The look came from a palette, not from the product.

The rebuild starts from the product's own words. Chemical Babel calls its entries *shelves* and their keys *addresses*, and calls itself a *library*, so the page is built as a printed chemical register: an accession number, a plate, and a register of measured properties. `DESIGN.md` holds the rules. What changed:

- **No colour of its own.** Ink on paper, with one red reserved for a correction. Every colour on the page now comes from the chemistry, which the atom tiles already encoded. The violet is gone.
- **No cards and no glass.** A catalogue entry is ruled, not boxed. The plate is the only framed object, which makes the specimen the hero.
- **No moving background.** A printed page does not drift. The drifting lights were the most generic thing in the old design; the paper now has fibre and nothing else.
- **Two typefaces**, splitting the page by who wrote what: EB Garamond for human prose, IBM Plex Mono for everything a machine produced, which is the address, the tokens, the SMILES, every measured value and every field label.
- **A graticule in the plate**, so a specimen sits on measured paper. This is the one modern graft on an otherwise classical structure.

### Typefaces, and the system font rule

Start here section 4 says "System font stack". The owner asked for an original interface, and a system stack resolves to the few faces every other page already uses. The page now self-hosts EB Garamond (variable, 400 to 700) and IBM Plex Mono (400 and 600), both SIL OFL, both latin-subset woff2, 74 KB in all. Their licences ship in `public/licenses/`.

Self-hosting keeps the Start here privacy rule intact: the page still fetches nothing from a third party, and the policy did not change.

The font swap cost a measured regression. A Lighthouse run gave Cumulative Layout Shift 0.373 and Performance 82, because a browser only finds a font named in a stylesheet after it has parsed that stylesheet, and the text reflows when the font lands. A build plugin now writes a preload for each emitted woff2 into the page, carrying the configured base so a project site under `/<repo>/` asks for the right path. Three runs after the fix: Performance 100, Cumulative Layout Shift 0.024, Largest Contentful Paint 1.3 s.

Checked in Firefox, WebKit and Chromium, in both schemes: both faces load and are the ones actually used, the three preloads are present, the graticule resolves, the element tiles compute to identical colours, and no engine logs an error or a failed request.

### The design critique

A designer reviewed the redesign with fresh eyes, from screenshots at three widths in both schemes. Nine findings were applied:

- The element hues were too faint to connect a tile to its atom in the drawing, and carbon's faint tint read as disabled. The chroma is up and carbon is honestly neutral.
- A skipped token was the loudest thing in the strip: most addresses end in them, and fifteen dashed boxes outweighed the five tokens that make the molecule. Its dash is now a hairline.
- Two property labels wrapped, which left bumps in an otherwise even table. The label column is 46 % and every row is one line.
- The strip is the hero, so its tiles are taller. Its label outranked its own hint by size, and both were set to 0.8125 rem with the label the bolder one. The printed-register redesign replaced that rule: a field label is now small mono and its hint is body size, which is the system the whole page uses, so the sizes no longer match this note.
- The hairline was 1.4:1 against the page in light mode, so the card edge and the table rules were invisible. It is darker.
- A failure read like help text. The error card takes the error colour on its whole border, and the engine's failed line is full-strength text. No side stripe: a coloured edge on one side is a pattern worth avoiding.
- Branch and ring tiles were cramped and read index-first. They have room, and the token's name leads.
- The two panels sat at the page gutter while the card's content sat inside it. They now share the card's spine.
- The accent carried both "act here" and "this is data". The address is in the text colour, so the accent is left to the primary button, focus and the solved bar.
- The signature movement left empty slots for about 150 ms, because only changed glyphs animate and they started from nothing. They now start faintly visible, so the address reads as a flip rather than a gap.

One finding was checked and rejected: the grain layer was reported as rendering nothing in either scheme. Comparing a flat patch of the page with the layer switched off shows that it does change pixels in both, so it stays.

### One scale for every drawing

Spotted on the live site: cyclopropane filled the plate edge to edge, because RDKit fits a molecule to its canvas, so three atoms were drawn as large as thirteen and the bond lengths changed from shelf to shelf. `src/chem.ts` now asks for the drawing with `get_svg_with_highlights` and `fixedBondLength: 48` instead of `get_svg(width, height)`. Every molecule is drawn at one scale; one too big for the canvas still shrinks to fit, which is most above about ten heavy atoms.

Measured at 320 by 240, drawn width before and after: cyclopropane 187 to 62, benzene 249 to 144, glycine 288 to 255, paracetamol and anything larger unchanged, because they already filled the canvas. The SVG that comes back has the same shape, so the colour-scheme rewrite still applies: it starts with the same header, carries one white ground and the `#000000` skeleton, and keeps its element colours.

This is a change to the reference code of PRD section 8.5, which otherwise matches character for character. It touches the drawing only and no address depends on it.

### The redesign in Firefox and WebKit

The redesign leans on four things that a second engine could drop in silence, so each was checked in Firefox, WebKit and Chromium, in both colour schemes:

- The themed drawing. A CSS variable and a `prefers-color-scheme` rule inside an SVG that is loaded through an `<img>` is the only way to colour it, because such an SVG cannot read the page's variables. All three engines honour it: the skeleton is dark on the near-white plate in light mode and light on the dark plate in dark mode, with red oxygen and blue nitrogen untouched. Had the variable not resolved, the skeleton would simply have vanished.
- `backdrop-filter` resolves to `blur(20px) saturate(1.5)` in all three. It also sits behind `@supports`, so an engine without it still gets a solid panel.
- `oklch()` with a variable lightness computes to the same value in all three, for the accent and for the element tiles.
- The masked hexagon renders in all three.

No console error and no failed request in any engine.

## Open items for the owner

- ~~Publish the site.~~ **Done.** The app is live at https://sophie-s-z.github.io/chemical-babel/ and publishes on each push to `main`. It cost nothing and uses no API key and no secret. Two steps needed the owner, because this session's GitHub access permits neither: making the repository public, which a free plan needs for Pages, and turning Pages on under Settings, Pages, Source: GitHub Actions.

  Checked against the live URL, not only against a green workflow: the engine started from the 7.4 MB `.wasm`, which GitHub Pages serves as `application/wasm`; the paracetamol shelf gave every value of the section 11 property vectors; search found aspirin; a token change rewrote the molecule; challenge c2 read "Solved with 5 tokens. Par: 5."; `og:image` had been rewritten to its absolute URL; and the browser logged no error and no failed request. GitHub Pages sends no custom headers, so the Content-Security-Policy came from the `<meta>` element the build injects, and the engine still ran under it.

  Turning Pages on cannot be automated, and this was tested rather than assumed. `configure-pages` takes an `enablement` option; with it, the run answered `Create Pages site failed: Resource not accessible by integration`. The token that Actions gives a workflow may deploy to a Pages site that exists, but may not create one, which is also why the deploy needs no API key. The option is out of the workflow again, so a run before Pages is on fails with the plainer `Get Pages site failed: Not Found`.
- The two typefaces are SIL OFL and their licence texts ship in `public/licenses/`, which is what the licence asks for. The About panel does not name them, because PRD section 5 fixes that copy word for word. Say so if you would rather it did.
- T-19: a check on a real Safari device (iPhone or Mac) is still useful. Playwright WebKit passed.
- USER-TEST 1 to 4 need test users. The deployed URL is ready for them.
- T-17: a manual screen-reader pass of flow F-1 is still useful. axe-core reports no violation and Lighthouse Accessibility is 100.
- Three choices of the design need approval, because the PRD is not explicit:
  - The token tiles show tokens without brackets ("=O", "=Branch" over "1"). PRD section 5 says "Each button shows its token". The accessible name is the exact token. To show the brackets, change `paint` in `src/ui/tokens.ts`.
  - Four short strings are new: the label "Tokens", the hint "Press a token to change it.", the plate text "The drawing and the properties need the chemistry engine.", and the picker title "Change token N".
  - The page carries other short strings that section 5 does not list, because the structure needs them: the labels "Address" and "SMILES", the summaries "Challenges" and "About and limits", the accessible names "Shelf", "Controls", "Random mode", "Engine download" and "Start: <challenge>", the word "none" for an empty SMILES in `shelf-summary`, the goal-bar prefix "Challenge: ", and "Par: ... Best: ..." in the Challenges panel.
  - `public/favicon.svg` uses the ink colour of the design, with a dark variant, where the T-1 block has `stroke="#1f6feb"`. `index.html` adds two `theme-color` elements that the T-1 head block does not have. Both are design choices and neither changes behaviour. To return to the letter of T-1, restore the stroke colour and drop the `<style>` and the two elements.
  - The atom tiles use the element hues of the RDKit drawing. The interface keeps one accent colour, and the element hues are data. Start here, section 4 says "One accent colour".
- Q-1 to Q-4 of PRD section 12 have no answer yet. The build uses the defaults: MIT licence, paracetamol start shelf, no analytics, the host's own address.
