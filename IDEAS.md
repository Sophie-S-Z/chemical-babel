# Ideas

Ideas that are outside the PRD. Nothing here is built.

- A map of drug-like regions (PRD section 10, phase 2). It needs a separate PRD.
- A "Copy" button next to the canonical SMILES in the property table.
- Show the role of each token in the strip: atom, branch, ring, index symbol, or skipped. The decoder reads some tokens as index symbols (for example the `[C]` after `[=Branch1]`) and ignores the tokens after a chain ends. This would explain why one token change moves the molecule as it does. It needs a decoder trace that does not change the frozen decoder.
- A short line in the picker that explains the selected branch or ring token, for example "Branch =1: a branch with a double bond, 1 index symbol".
