# Regenerates tests/unit/fixtures/decode.json with the Python reference.
# Needs: pip install selfies==2.2.0
import json, random, sys
import selfies as sf

TOKENS = ['[C]', '[Ring1]', '[Ring2]', '[Branch1]', '[=Branch1]', '[#Branch1]', '[Branch2]', '[=Branch2]',
          '[#Branch2]', '[O]', '[N]', '[=N]', '[=C]', '[#C]', '[S]', '[P]',
          '[=O]', '[#N]', '[=S]', '[#S]', '[=P]', '[#P]', '[B]', '[=B]',
          '[#B]', '[F]', '[Cl]', '[Br]', '[I]', '[=Ring1]', '[=Ring2]', '[nop]']
assert len(TOKENS) == 32 and all(t == '[nop]' or t in sf.get_semantic_robust_alphabet() for t in TOKENS)
# Half of the strings favour carbon, branch, and ring tokens, so that rings and branches get tested.
POOL = [0, 0, 0, 0, 12, 12, 9, 10, 11, 13, 14, 15, 1, 1, 2, 3, 3, 4, 5, 6, 7, 8, 29, 30, 16, 17, 18, 19, 20, 21, 22, 23, 24, 31, 25]
rng = random.Random(20261122)
rows = []
for i in range(int(sys.argv[2]) if len(sys.argv) > 2 else 2000):
    digits = [rng.randrange(32) for _ in range(20)] if i % 2 == 0 else [rng.choice(POOL) for _ in range(20)]
    rows.append([digits, sf.decoder(''.join(TOKENS[d] for d in digits))])
json.dump(rows, open(sys.argv[1], 'w'), separators=(',', ':'))
print(len(rows), 'rows')
