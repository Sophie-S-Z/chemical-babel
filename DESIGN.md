# Design

The design rules of Chemical Babel. The PRD (section 5 and Start here, section 4) fixes the structure, the copy, and these rules: system font stack, one accent colour, sentence case, one primary action, a 720 px column, and no animation. This file records the choices inside those rules.

## Scene

A student, a teacher, or a chemistry hobbyist opens a shared link on a phone or on a classroom projector, in daylight, and explores for a few minutes. Light is the default. Dark follows the system setting.

## Colour

The interface is iron-gall ink on cool paper. The ink is the one accent colour: the primary button, links, the address, focus rings, and the solved goal. All other colour comes from the chemistry.

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `--paper` | `oklch(0.972 0.005 285)` | `oklch(0.19 0.012 285)` | Page |
| `--leaf` | `oklch(0.993 0.003 285)` | `oklch(0.23 0.014 285)` | Shelf card, goal bar, picker, fields |
| `--text` | `oklch(0.24 0.02 285)` | `oklch(0.93 0.01 285)` | Body text |
| `--graphite` | `oklch(0.47 0.02 285)` | `oklch(0.75 0.02 285)` | Labels, hints, row headers |
| `--rule`, `--rule-strong` | `0.87` and `0.62` lightness | `0.34` and `0.56` lightness | Dividers; control borders (3:1 or more) |
| `--ink` | `oklch(0.33 0.09 285)` | `oklch(0.8 0.08 285)` | The accent |
| `--error` | `oklch(0.5 0.18 27)` | `oklch(0.77 0.13 27)` | Search and address messages |

The drawing plate is white in both themes, because the RDKit drawing has a white background.

## Token tiles

The token strip is the one memorable element. Each token is a tile, like a type sort.

- An atom tile has the hue of its atom in the RDKit drawing: N 264, O 29, S 105, P 55, F 195, Cl 142, Br 55 (low chroma), I 305. C and B are neutral, as in the drawing. Thus a token and its atom match.
- Shape tells the kind, so colour is never the only signal: an atom tile is filled, a branch tile is outlined, a ring tile is round, and a `nop` tile is dashed.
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
- Radii: 8 px for controls, the goal bar, and the plate; 12 px for the card and the picker; 6 px for tiles; round for ring tiles.
- One card: the shelf. The goal bar is a bordered notice. The Challenges and About panels are plain disclosure sections with `h2` headings.

## What is in the DOM

The PRD says the goal bar is "shown only when a challenge is active" and that `shelf-error` "replaces the shelf card". Both are literal: each leaves the DOM when it does not apply, rather than being hidden. `shelf-summary`, the live region, stays, so a screen reader keeps announcing into the same region.

## Interaction

- No motion. State changes are instant. The engine progress bar is a static track.
- Every control is 44 px or taller. Links get the same hit area from vertical padding.
- Focus ring: 3 px of ink, 2 px offset.
- After Find or Go, focus moves to the shelf card, so the result is in view and keyboard users follow it.
