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

## The drawing

RDKit fits a molecule to its canvas, so a three-atom ring came out as large as a thirteen-atom one. `src/chem.ts` fixes the bond length at 48, so a small molecule looks small and two shelves can be compared. A molecule too big for the canvas still shrinks to fit.

RDKit also paints a black skeleton on one white rectangle, which fights a dark page. The drawing goes into an `<img>`, so it cannot read the page's variables: `src/ui/shelf.ts` gives the SVG its own variable and a `prefers-color-scheme` rule, drops the white rectangle, and lets it answer the scheme itself. Element colours are untouched, because they carry meaning.

## Layout

- One 720 px column.
- No cards. A catalogue entry is ruled, not boxed: the accession number heads the entry over a 2 px rule, and hairlines separate the rest. The plate is the only framed object on the page, which makes it the hero.
- The plate and the property register sit side by side from 680 px; below that they stack.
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

## Craft floor

- Every control is 44 px or taller; links get the same hit area from padding.
- Focus is a 2 px ink outline with a 3 px offset.
- Text meets WCAG AA in both schemes; axe-core reports no violation across 14 screens.
- No horizontal scroll from 320 px to 1920 px.
- Long numbers wrap after a comma, so the 31-digit library size never pushes the page wide.
