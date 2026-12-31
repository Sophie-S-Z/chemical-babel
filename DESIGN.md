# Design

The design rules of Chemical Babel.

## The concept

**A printed chemical register.** The product's own words are *shelf*, *address* and *library*, so the page is built as a catalogue of specimens: an accession number, a plate, and a register of measured properties. Ink on paper.

That decides everything else. A catalogue has no glass, no glow and no drifting gradient. It is set in type, ruled with hairlines, and printed in one colour. Which means the interface carries no colour of its own, and every colour on the page comes from the chemistry, which is the whole point of the product.

The one modern graft: the plate is ruled with a **graticule**, as on a measuring instrument, so a specimen is drawn on measured paper rather than blank stock. Catalogue structure, instrument surface.

## What the owner asked for, and what it overrides

The owner asked for a premium, original interface and said the earlier one looked generic. It did: it had a drifting violet glow behind the hero, glass panels, a card around everything and a violet accent, which are four of the commonest marks of a machine-made page. All four are gone.

Three rules of the written spec are overridden on the owner's instruction, each recorded in `DECISIONS.md`:

- Start here section 4 says **system font stack**. The page now self-hosts two typefaces. They are served from the app's own origin, so the privacy rule that nothing is fetched from a third party still holds.
- PRD section 9 says **the app has no animation**. It has a small motion system, entirely inside `prefers-reduced-motion: no-preference`.
- FR-5 says the drawing sits **on a white panel**. It answers the colour scheme instead.

Everything else holds: one accent, sentence case, one primary action, the 720 px column, same-origin assets, and every copy string.

## Type

Two faces, each with a job, and the split is the product's own logic: a serif for what a person wrote, a mono for what a machine produced.

| Face | Used for | Licence |
| --- | --- | --- |
| **EB Garamond** (variable, 400 to 700) | The title, headings and all prose | SIL OFL |
| **IBM Plex Mono** (400, 600) | The address, the tokens, the SMILES, every measured value, field labels, buttons and inputs | SIL OFL |

Both are self-hosted as latin-subset woff2, 74 KB in all, and the page preloads them so text never reflows when they arrive.

- Title: `clamp(2.5rem, 1.6rem + 4vw, 3.75rem)`, weight 600, tracking −0.02em, `text-wrap: balance`.
- Prose measure is capped at 54 to 62 characters.
- Field labels are small mono with 0.06em tracking, in sentence case. They are register labels beside their data, never eyebrows above a heading.
- Measured values use `font-variant-numeric: tabular-nums`, so a column of numbers aligns.

## Colour

Ink and paper, and nothing else. The ink is near-black with a blue cast rather than pure black; the paper is a cool archival white rather than cream.

| Token | Role |
| --- | --- |
| `--paper`, `--sheet` | The page, and the plate and drawer that sit on it |
| `--ink`, `--ink-2` | Text, and secondary text |
| `--rule`, `--rule-2` | Hairlines, and the heavier rules on controls |
| `--oxide` | Red ink, used only to mark a correction, as a register would |
| `--grid` | The graticule inside the plate |

Dark mode is the same register as a darkroom print: inverted, still flat, with no glow anywhere.

Emphasis comes from ink, weight and rules, not from a second hue. The primary action is a solid block of ink with paper-coloured type. The solved state is set in bold with a check mark.

## The chemistry is the colour

- An atom's tile takes the hue that atom has in the plate: N 264, O 29, S 100, P 55, F 195, Cl 148, Br 50, I 310. Carbon and boron are neutral in the plate, so they are neutral here.
- The hues are mixed as printing inks, strong enough to connect a tile to its atom at a glance.
- Shape carries the kind as well, so colour is never the only signal: an atom tile is filled, a branch tile is outlined, a ring tile is round, a skipped token is dashed and quiet.
- Most addresses end in skipped tokens, so those are drawn as rests, not notes.
- A branch or ring tile leads with the token's name and lets the index follow, and the name never breaks mid-word, because the visible text must stay readable as part of the tile's accessible name.

## The two figures

Both read numbers the page already shows, so neither adds a claim. A figure that invented a value would break PRD section 9, which allows computed properties and no prediction.

- **Rule-of-five bars.** Four rows of the register carry a bar of how much of its Lipinski limit the value uses, with the limits of `druglike.ts` exactly: weight 500, cLogP 5, donors 5, acceptors 10. The bar takes the place of the row's own rule, so it costs no height. Over the limit the fill takes the red ink. The row states the number, the Rule of five row states the verdict, and a caption says what the bars are, so a reader who cannot see them loses nothing.
- **Composition.** A stacked bar of the atoms, in the hues of the plate, with the counts listed under it. Counting atoms needs no engine, so this figure draws before the drawing does. The list is the data and the bar is marked `aria-hidden`, so a screen reader reads "C 8, N 1, O 2" once.

## Where a reader can take a molecule

Almost every shelf of the library is a molecule nobody has made, so a database link misses most of the time. The owner reported exactly that. Three destinations, and a line that says which is which:

| Link | Works for | Carries |
| --- | --- | --- |
| **MolView** | **Every shelf**, known or not | The canonical SMILES. A 2D sketch and a live 3D model. |
| **PubChem** | A molecule a chemist has made | The InChIKey. |
| **CDK Depict** | **Every shelf** | The canonical SMILES. A publication-quality vector drawing. |

Two were tested and deliberately left out. **ChemSpider** has no search that a link can address: its query lives in a client-side store, so every URL form loads an empty form. **ChEMBL** answers a molecule that does not exist with about 1,500 confident-looking hits, because it matches the InChIKey as text. That is the one thing this app must never do.

Every SMILES goes through `encodeURIComponent`. A raw `#` from a triple bond ends the URL, and the far end then draws a different, smaller molecule without saying so. An end-to-end test pins this on `B#B`, the shelf of the all-zero address.

## The drawing

RDKit fits a molecule to its canvas, so a three-atom ring came out as large as a thirteen-atom one. `src/chem.ts` fixes the bond length at 48, so a small molecule looks small and two shelves can be compared. A molecule too big for the canvas still shrinks to fit.

RDKit also paints a black skeleton on one white rectangle, which fights a dark page. The drawing goes into an `<img>`, so it cannot read the page's variables: `src/ui/shelf.ts` gives the SVG its own variable and a `prefers-color-scheme` rule, drops the white rectangle, and lets it answer the scheme itself. Element colours are untouched, because they carry meaning.

## Layout

The owner reported scrolling on every draw. That was measurable: a fixed 720 px column made the page **1616 px tall at every window width**, so a wider window bought nothing and the plate, the register and the links sat below the fold on a 1920 x 980 desktop. The column is gone.

- The entry is one grid. The specimen, the strip and the register are **columns of it**, not blocks stacked above it.
  - Under 880 px: one column, the plate first, so a phone shows the result of a draw on its first screen.
  - 880 to 1079 px: the specimen beside the strip, with the register under the strip.
  - 1080 px and over: three columns, and the strip reads as a block of five by four.
- The controls hold the top of the window at every width, so the primary action is never a scroll away.
  - From 900 px the whole bar sticks: Random, the mode switch, Find and Go on one ruled line.
  - Below 900 px only the first row sticks, which is Random and the mode switch. The section takes `display: contents` there, so that row becomes a child of the page and can hold the top; sticking the whole section would put two labelled fields on a phone screen and take a fifth of it. The Controls landmark survives this in all three engines, which is checked.
- The result: the page is **1126 px** tall, and from 1080 px the whole record is on one screen. At 1512 x 860 nothing needs scrolling.
- The title band folds to one line from 900 px, because its height costs a reader the plate.
- No cards. A catalogue entry is ruled, not boxed: the accession number heads the entry over a 2 px rule, and hairlines separate the rest. The plate is the only framed object on the page, which makes it the hero.
- The plate and the register sit side by side from 880 px, and the strip joins them as a third column from 1080 px.
- Under 600 px the plate comes first in the entry, so the result of a draw is on the first screen of a phone, and the matter above it stays tight enough to keep it there.
- 10 tiles to a row from 600 px, 5 below.
- The picker is a drawer pulled over the page: all 32 sorts fit one phone screen.

## Motion

One system: two durations (120 ms, 200 ms), one curve, and only `transform` and `opacity`.

- **The signature movement**: a new accession number settles one glyph at a time, like a mechanical counter. Only the glyphs that changed move, and they start faintly visible, so no slot is ever empty.
- The plate settles in. Controls answer hover and press.
- The background never moves. A printed page does not drift, and a drifting gradient was the single most generic thing about the earlier design.
- Everything is inside `@media (prefers-reduced-motion: no-preference)`. Under `reduce` the page runs no animation at all.

## What is in the DOM

The spec says the goal bar is "shown only when a challenge is active" and that `shelf-error` "replaces the shelf card". Both are literal: each leaves the DOM when it does not apply. `shelf-summary`, the live region, stays, so a screen reader keeps announcing into the same region.

## The back matter

Both panels are sections of the catalogue, each opened by one rule and a heading. The disclosure mark is a `+` that becomes a `\u2212`, because the browser's own triangle is the one mark on the page that was not ours.

- **Challenges** carries a tally beside its heading, so a shut panel still reports progress. Each row is a numbered entry: the number, the name, the goal, then par and best as a small register, with Start at the right. A solved row takes a check mark beside its best score. The running one takes the ink rule, a bold number and the word "Running.", because a coloured side stripe would be the same decorative trick refused for the failed shelf and would carry the state in colour alone.
- **About and limits** sets its prose in two columns from 1080 px, as the back matter of a catalogue does, and ends with a register of the four licences the app ships.

## Taking a molecule away

- **Copy** on the SMILES line copies the string the page shows.
- **Download the drawing** saves the SVG already on the page, named for its shelf. It costs no request, and the file carries its own colour-scheme rule, so it answers a dark reader on its own.
- **Look this molecule up** holds the three outbound destinations.

## Printing

The concept is a printed register, so a shelf prints as one sheet. The controls, the status line, the goal bar and the page actions drop out, the grain goes, the colours go to black on white, and the entry sets in one column with the specimen, the strip and the register each kept whole.

## Craft floor

- Every control is 44 px or taller; links get the same hit area from padding.
- Focus is a 2 px ink outline with a 3 px offset.
- Text meets WCAG AA in both schemes; axe-core reports no violation across 14 screens.
- No horizontal scroll from 320 px to 1920 px.
- Long numbers wrap after a comma, so the 31-digit library size never pushes the page wide.
