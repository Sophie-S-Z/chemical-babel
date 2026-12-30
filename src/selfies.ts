// selfies.ts: SELFIES decoder and encoder for the fixed 32-token alphabet of Chemical Babel.
// The decoder is a port of selfies 2.2.0 (Python, Apache-2.0): decoder.py, grammar_rules.py,
// mol_graph.py, utils/smiles_utils.py. Its SMILES output is byte-identical to selfies.decoder().
// DO NOT change the token order or the tables after launch: every address depends on them.

export const TOKENS = [
  '[C]', '[Ring1]', '[Ring2]', '[Branch1]', '[=Branch1]', '[#Branch1]', '[Branch2]', '[=Branch2]',
  '[#Branch2]', '[O]', '[N]', '[=N]', '[=C]', '[#C]', '[S]', '[P]',
  '[=O]', '[#N]', '[=S]', '[#S]', '[=P]', '[#P]', '[B]', '[=B]',
  '[#B]', '[F]', '[Cl]', '[Br]', '[I]', '[=Ring1]', '[=Ring2]', '[nop]',
];
export const NOP = 31;
export const LENGTH = 20;

export interface Bond { src: number; dst: number; order: number; ring: boolean }
export interface Atom { el: string; cap: number; out: Bond[] }

// Bonding capacity of each element (selfies default constraints).
const CAP: Record<string, number> = { C: 4, N: 3, O: 2, S: 6, P: 5, B: 3, F: 1, Cl: 1, Br: 1, I: 1 };
const ORDER: Record<string, number> = { '': 1, '=': 2, '#': 3 };

// kind: 0 atom, 1 branch, 2 ring, 3 nop
interface AtomInfo { kind: 0; order: number; el: string; cap: number }
interface IndexInfo { kind: 1 | 2; order: number; n: number }
type Info = AtomInfo | IndexInfo | { kind: 3 };
const INFO: Info[] = TOKENS.map((t): Info => {
  const m = /^[[]([=#]?)(Branch|Ring)?([A-Za-z]*)([123])?]$/.exec(t)!;
  const order = ORDER[m[1]];
  if (t === '[nop]') return { kind: 3 };
  if (m[2] === 'Branch') return { kind: 1, order, n: Number(m[4]) };
  if (m[2] === 'Ring') return { kind: 2, order, n: Number(m[4]) };
  return { kind: 0, order, el: m[3], cap: CAP[m[3]] };
});

// digits: array of 20 integers in [0, 32). Returns the molecular graph.
// atoms[i] = { el, cap, out: [bond] }, bond = { src, dst, order, ring }
export function decodeGraph(digits: number[]): Atom[] {
  const syms = digits.filter((d) => d !== NOP);
  const atoms: Atom[] = [], count: number[] = [], bonds = new Map<string, Bond>(), rings: [number, number, number][] = [];
  let pos = 0;
  const readIndex = (n: number): number => {
    let q = 0;
    for (let i = 0; i < n; i++) {
      const d = pos < syms.length ? syms[pos++] : 0;
      q = q * 16 + (d < 16 ? d : 0);
    }
    return q;
  };
  const derive = (maxDerive: number, initState: number, root: number): number => {
    let n = 0, state: number | null = initState, prev = root;
    while (state !== null && n < maxDerive) {
      if (pos >= syms.length) break;
      const t = INFO[syms[pos++]];
      n++;
      let next: number | null;
      if (t.kind === 1) {
        if (state <= 1) next = state;
        else {
          const init: number = Math.min(state - 1, t.order);
          next = state - init;
          const q = readIndex(t.n);
          n += t.n + derive(q + 1, init, prev);
        }
      } else if (t.kind === 2) {
        if (state === 0) next = state;
        else {
          const order: number = Math.min(t.order, state);
          next = state - order === 0 ? null : state - order;
          const q = readIndex(t.n);
          n += t.n;
          rings.push([Math.max(0, prev - (q + 1)), prev, order]);
        }
      } else {
        const a = t as AtomInfo;                 // syms holds no [nop], so t is an atom token
        const order: number = state === 0 ? 0 : Math.min(a.order, state, a.cap);
        next = a.cap - order === 0 ? null : a.cap - order;
        const idx = atoms.length;
        atoms.push({ el: a.el, cap: a.cap, out: [] });
        count.push(order);
        if (order > 0) {
          const b = { src: prev, dst: idx, order, ring: false };
          atoms[prev].out.push(b);
          bonds.set(prev + ',' + idx, b);
          count[prev] += order;
        }
        prev = idx;
      }
      if (next === null) break;
      state = next;
    }
    while (n < maxDerive && pos < syms.length) { pos++; n++; }
    return n;
  };
  derive(Infinity, 0, -1);

  const made = new Array<number>(atoms.length).fill(0);
  for (const [l, r, want] of rings) {
    if (l === r) continue;
    const lfree = atoms[l].cap - count[l], rfree = atoms[r].cap - count[r];
    if (lfree <= 0 || rfree <= 0) continue;
    const order = Math.min(want, lfree, rfree);
    const old = bonds.get(l + ',' + r);
    if (old) {
      const neu = Math.min(order + old.order, 3), diff = neu - old.order;
      old.order = neu;
      const back = bonds.get(r + ',' + l);
      if (back) back.order = neu;
      count[l] += diff;
      count[r] += diff;
    } else {
      const a = { src: l, dst: r, order, ring: true }, b = { src: r, dst: l, order, ring: true };
      atoms[l].out.splice(made[l], 0, a);
      atoms[r].out.splice(made[r], 0, b);
      bonds.set(l + ',' + r, a);
      bonds.set(r + ',' + l, b);
      count[l] += order;
      count[r] += order;
      made[l]++;
      made[r]++;
    }
  }
  return atoms;
}

const BOND_CHAR = ['', '', '=', '#'];

// Graph -> SMILES. Same traversal as selfies mol_to_smiles.
export function graphToSmiles(atoms: Atom[]): string {
  if (atoms.length === 0) return '';
  const out: string[] = [], ringLog = new Map<string, number>();
  const stack: [number, number, boolean][] = [[0, 0, false]];
  while (stack.length) {
    const top = stack[stack.length - 1];
    const [curr, bi, closing] = top;
    const edges = atoms[curr].out;
    if (bi === 0) out.push(atoms[curr].el);
    if (bi < edges.length) {
      const b = edges[bi];
      top[1] = bi + 1;
      if (b.ring) {
        const key = Math.min(b.src, b.dst) + ',' + Math.max(b.src, b.dst);
        if (!ringLog.has(key)) ringLog.set(key, ringLog.size + 1);
        const num = ringLog.get(key)!;
        out.push(BOND_CHAR[b.order], num >= 10 ? '%' + num : String(num));
      } else {
        const branch = bi < edges.length - 1;
        if (branch) out.push('(');
        out.push(BOND_CHAR[b.order]);
        stack.push([b.dst, 0, branch]);
      }
    } else {
      stack.pop();
      if (closing) out.push(')');
    }
  }
  return out.join('');
}

export const decode = (digits: number[]): string => graphToSmiles(decodeGraph(digits));

export interface Facts { heavyAtoms: number; ringBonds: number; elements: Set<string> }

// Cheap facts for filters. No RDKit needed.
export function graphFacts(atoms: Atom[]): Facts {
  let ringBonds = 0;
  const elements = new Set<string>();
  for (const a of atoms) {
    elements.add(a.el);
    for (const b of a.out) if (b.ring && b.src < b.dst) ringBonds++;
  }
  return { heavyAtoms: atoms.length, ringBonds, elements };
}

// ---------------------------------------------------------------------------------------------
// Encoder: Kekule, non-isomeric, single-fragment SMILES -> token digits (no padding), or null.
// Port of selfies smiles_to_mol and _fragment_to_selfies for the subset that RDKit writes.
const DIGIT = new Map(TOKENS.map((t, i) => [t, i]));
// A bracket atom with only an H count (for example [SH], [PH]) is the same element with implicit H.
const ATOM_RE = /^(?:(Cl|Br|[BCNOSPFI])|[[]([BCNOSP])H[0-9]?])/;

interface RingOpen { atom: number; pos: number; order: number; hasBond: boolean }

export function encodeKekule(smiles: string): number[] | null {
  const atoms: { name: string; out: (Bond | null)[] }[] = [];
  const prevStack = [-1], ringLog = new Map<string, RingOpen>(), seen = new Set<string>();
  let i = 0, chainStart = true, open = 0;
  while (i < smiles.length) {
    let order = 1, hasBond = false;
    if (smiles[i] === '-' || smiles[i] === '=' || smiles[i] === '#') {
      order = smiles[i] === '=' ? 2 : smiles[i] === '#' ? 3 : 1;
      hasBond = true;
      i++;
      if (i === smiles.length) return null;
    }
    const prev = prevStack[prevStack.length - 1];
    const rest = smiles.slice(i);
    const m = ATOM_RE.exec(rest);
    if (m) {
      const idx = atoms.length;
      atoms.push({ name: m[1] || m[2], out: [] });
      if (prev >= 0) {
        atoms[prev].out.push({ src: prev, dst: idx, order, ring: false });
        seen.add(prev + ',' + idx);
      }
      prevStack[prevStack.length - 1] = idx;
      chainStart = false;
      i += m[0].length;
    } else if (chainStart) {
      return null;
    } else if (rest[0] === '(') {
      if (hasBond) return null;
      prevStack.push(prev);
      open++;
      chainStart = true;
      i++;
    } else if (rest[0] === ')') {
      if (hasBond || open === 0) return null;
      prevStack.pop();
      open--;
      i++;
    } else if (/^([0-9]|%[0-9][0-9])/.test(rest)) {
      const num = rest[0] === '%' ? rest.slice(0, 3) : rest[0];
      if (!ringLog.has(num)) {
        atoms[prev].out.push(null);
        ringLog.set(num, { atom: prev, pos: atoms[prev].out.length - 1, order, hasBond });
      } else {
        const l = ringLog.get(num)!;
        ringLog.delete(num);
        const key = Math.min(l.atom, prev) + ',' + Math.max(l.atom, prev);
        if (l.atom === prev || seen.has(key)) return null;
        if (l.hasBond && hasBond && l.order !== order) return null;
        seen.add(key);
        const o = Math.max(l.order, order);
        atoms[l.atom].out[l.pos] = { src: l.atom, dst: prev, order: o, ring: true };
        atoms[prev].out.push({ src: prev, dst: l.atom, order: o, ring: true });
      }
      i += num.length;
    } else {
      return null;                           // any other character: outside the supported subset
    }
  }
  if (atoms.length === 0 || open !== 0 || ringLog.size !== 0 || chainStart) return null;

  // After the checks above, each ring placeholder (null) holds its bond.
  const indexSyms = (q: number): number[] => {
    if (q === 0) return [0];
    const s: number[] = [];
    while (q) { s.unshift(q % 16); q = Math.floor(q / 16); }
    return s;
  };
  const tok = (s: string): number | undefined => DIGIT.get(s);
  const fragment = (bondIn: Bond | null, root: number): (number | undefined)[] => {
    const derived: (number | undefined)[] = [];
    let bond = bondIn, curr = root;
    for (;;) {
      derived.push(tok('[' + (bond ? BOND_CHAR[bond.order] : '') + atoms[curr].name + ']'));
      const edges = atoms[curr].out as Bond[];
      for (let k = 0; k < edges.length; k++) {
        const b = edges[k];
        if (b.ring) {
          if (b.src < b.dst) continue;
          const q = indexSyms(b.src - b.dst - 1);
          derived.push(tok('[' + BOND_CHAR[b.order] + 'Ring' + q.length + ']'), ...q);
        } else if (k === edges.length - 1) {
          bond = b;
          curr = b.dst;
        } else {
          const br = fragment(b, b.dst);
          const q = indexSyms(br.length - 1);
          derived.push(tok('[' + BOND_CHAR[b.order] + 'Branch' + q.length + ']'), ...q, ...br);
        }
      }
      if (edges.length === 0 || edges[edges.length - 1].ring) break;
    }
    return derived;
  };
  const digits = fragment(null, 0);
  return digits.some((d) => d === undefined) ? null : (digits as number[]);
}
