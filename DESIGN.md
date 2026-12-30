# Design

The design rules of Chemical Babel. The PRD (section 5 and Start here, section 4) fixes the structure, the copy, and these rules: system font stack, one accent colour, sentence case, one primary action, a 720 px column, and no animation. This file records the choices inside those rules.

## What the owner asked for

The owner asked for a premium, modern, futuristic interface, which overrides three rules of the written spec. Each override is deliberate and recorded in `DECISIONS.md`:

- PRD section 9 says "The app has no animation." The app now has a motion system. It stops completely under `prefers-reduced-motion: reduce`, which is checked.
- FR-5 says the drawing sits "on a white panel". The drawing now answers the colour scheme.
- The favicon and two `theme-color` elements differ from the frozen T-1 blocks.

Everything else holds: the system font stack, one accent colour, sentence case, one primary action, the 720 px column, same-origin assets only, and the performance budget.

## Scene

A student, a teacher, or a chemistry hobbyist opens a shared link on a phone or on a classroom projector, in daylight, and explores for a few minutes. Light is the default. Dark follows the system setting.

## Concept: deep field

The app looks into a library of 10^30 molecules, so it reads as a precision instrument floating over a living field. One accent carries the whole interface. Every other colour comes from the chemistry, because an atom's tile takes the hue that atom has in the drawing.

## Colour

Every colour is `oklch`, so lightness is perceptual and the two themes stay in step. The tokens are in `:root` and redefined under `prefers-color-scheme: dark`.

| Token | Use |
| --- | --- |
| `--bg`, `--bg-2` | The page, and the tint the field sits on |
| `--panel`, `--panel-solid`, `--edge`, `--sunk` | Glass surfaces, their lit top edge, and input wells |
| `--text`, `--muted` | Body text and secondary text |
| `--line`, `--line-strong` | Dividers, and control borders at 3:1 or more |
| `--accent`, `--accent-soft`, `--on-accent` | The one accent: the primary button, links, focus, the solved goal |

The accent means "act here", so it stays off the data. The address is set in the text colour: its monospace, its size, its tracking and its tabular figures already separate it, and inside the shelf card the only colour is the chemistry.
| `--field-1`, `--field-2`, `--field-3` | The three lights of the background field |

### The field

Three soft radial lights drift behind the page on `body::before`, over a fine grain on `body::after`. Both are decoration on pseudo-elements, so they add no element and no tab stop. The grain is an inline `feTurbulence` data URI, which keeps the page same-origin.

### Glass

The shelf card, the goal bar and the picker share one surface: a translucent panel with `backdrop-filter`, a hairline border and a lit top edge, behind `@supports` so a browser without it still gets a solid panel. Two elevations only: panel and modal.

### The drawing

Every molecule is drawn at one scale. RDKit fits a molecule to its canvas, so a three-atom ring came out as large as a thirteen-atom one and the bond lengths changed from shelf to shelf. `src/chem.ts` fixes the bond length at 48, so a small molecule looks small and two shelves can be compared. A molecule too big for the canvas, which is most above about ten heavy atoms, still shrinks to fit.

RDKit paints a black skeleton on one white rectangle, which fights a dark page. The drawing goes into an `<img>`, so it cannot read the page's variables. `src/ui/shelf.ts` gives the SVG its own variable and a `prefers-color-scheme` rule, drops the white rectangle, and lets the drawing answer the scheme itself. Element colours, red oxygen and blue nitrogen, are untouched, because they carry meaning. Light mode keeps the near-white plate that chemists expect; dark mode draws the skeleton in light ink on the dark surface.

## Token tiles

The token strip is the one memorable element. Each token is a tile, like a type sort.

- An atom tile has the hue of its atom in the RDKit drawing: N 264, O 29, S 105, P 55, F 195, Cl 142, Br 55 (low chroma), I 305. C and B are neutral, as in the drawing. Thus a token and its atom match.
- Shape tells the kind, so colour is never the only signal: an atom tile is filled, a branch tile is outlined, a ring tile is round, and a `nop` tile is dashed.
- The hue has to be strong enough to connect a tile to its atom in the drawing, so the tint is read at a glance rather than guessed at. Carbon and boron are neutral, because they are neutral in the drawing too.
- Most addresses end in skipped tokens, so a `nop` tile is drawn as a rest, not a note: its dash is a hairline. A strip of fifteen empty slots must not outweigh the five tokens that make the molecule.
- A branch or ring tile leads with the token's name and lets the index follow, and the name never breaks mid-word, because the visible text has to stay readable as part of the tile's accessible name.
- A tile shows the token without brackets ("=O"). A branch or ring tile shows its bond and kind above its index count ("=Branch" over "1"). The accessible name of each tile is the exact token ("[=Branch1]"), and the visible text is part of it (WCAG 2.5.3).
- The picker uses the same tiles. A ring marks the current token (`aria-current="true"`). Each group label sits beside its tiles, so the picker fits a phone screen. The arrow keys, Home, and End move between tiles.
- The strip has the visible label "Tokens" and the hint "Press a token to change it."

## Type

- System UI sans for the interface. Monospace only where the content is code: the address, the tokens, the SMILES, and the two input fields.
- Scale ratio 1.25: 0.8, 1, 1.25, 1.953 rem. The title is 1.953 rem at weight 750.
- Labels are small, sentence case, and graphite. No all-caps.
- Long numbers wrap after a comma (`<wbr>`), so the page has no horizontal scroll at 320 px.

## Layout

- 720 px column with a 16 px gutter.
- The two fields share one row at 640 px and wider.
- The drawing and the property table sit side by side at 680 px and wider. Below that, they stack.
- While the engine is not ready, a plate of the same size keeps the place of the drawing.
- Below 600 px the drawing comes first in the card, so the result of Random is on the first screen of a phone. Random and the mode switch share a row, and Copy link sits beside the address.
- The goal bar is sticky at the top of the screen during a challenge. Its measured height is the scroll padding of the page, so it never covers a focused element. The picker head has the same protection.
- 10 tiles in each row at 600 px and wider, 5 below.
- Radii: 10 px for controls, the goal bar and the plate; 18 px for the card and the picker; 8 px for tiles; round for ring tiles.
- The Challenges and About panels take the card's horizontal padding, so the card and both panels share one content spine. Their rules still run the full width.
- One card: the shelf. The goal bar is a bordered notice. The Challenges and About panels are plain disclosure sections with `h2` headings.

## What is in the DOM

The PRD says the goal bar is "shown only when a challenge is active" and that `shelf-error` "replaces the shelf card". Both are literal: each leaves the DOM when it does not apply, rather than being hidden. `shelf-summary`, the live region, stays, so a screen reader keeps announcing into the same region.

## Motion

One system: two durations (`--dur-1` 130 ms, `--dur-2` 220 ms) and one curve (`--ease`). Only `transform` and `opacity` animate, so nothing reflows.

- **The signature movement.** A new address resolves one glyph at a time, staggered 14 ms, like a departure board. Only the characters that changed move, so a shared link opens calmly and a draw reads as a roll. This is the one memorable moment; everything else is quiet.
- The field drifts over 74 seconds. The drawing settles in. The picker lifts. Controls answer hover and press.
- The whole system is inside `@media (prefers-reduced-motion: no-preference)`. Under `reduce` the page runs no animation at all, which is checked: `document.getAnimations()` is empty and two frames a second apart are identical.
- The engine progress element stays a static track, because an indeterminate bar animates even under `reduce`.

## Interaction
- Every control is 44 px or taller. Links get the same hit area from vertical padding.
- Focus ring: 3 px of ink, 2 px offset.
- After Find or Go, focus moves to the shelf card, so the result is in view and keyboard users follow it.
