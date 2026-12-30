// babel-core: rank/unrank, an invertible permutation on [0, N), and an address codec.
// Pure BigInt. No dependencies. The same code runs in a browser and in Node 22.
// DO NOT change any constant after launch: every shared address depends on them.

const MASK = (1n << 64n) - 1n;

// splitmix64 step: a 64-bit mixing function.
export function mix64(z: bigint): bigint {
  z = (z + 0x9E3779B97F4A7C15n) & MASK;
  z = ((z ^ (z >> 30n)) * 0xBF58476D1CE4E5B9n) & MASK;
  z = ((z ^ (z >> 27n)) * 0x94D049BB133111EBn) & MASK;
  return z ^ (z >> 31n);
}

// ASCII key -> 64-bit seed.
export function hashKey(key: string): bigint {
  let h = 0n;
  for (let i = 0; i < key.length; i++) h = mix64(h ^ BigInt(key.charCodeAt(i)));
  return h;
}

// Smallest m with m * m >= n.
export function ceilSqrt(n: bigint): bigint {
  if (n < 2n) return n;
  let x = 1n << BigInt((n.toString(2).length + 1) >> 1);
  for (;;) {
    const y = (x + n / x) >> 1n;
    if (y >= x) break;
    x = y;
  }
  return x * x === n ? x : x + 1n;
}

// Feistel round function. It does not need to be invertible.
function roundFn(R: bigint, seed: bigint, round: number, M: bigint, blocks: bigint): bigint {
  let h = mix64(seed ^ BigInt(round));
  let r = R;
  do {
    h = mix64(h ^ (r & MASK));
    r >>= 64n;
  } while (r > 0n);
  let out = 0n;
  for (let i = 0n; i < blocks; i++) out = (out << 64n) | mix64(h + i);
  return out % M;
}

export interface Permutation {
  N: bigint;
  enc(x: bigint): bigint;
  dec(y: bigint): bigint;
}

// A bijection on [0, N). enc and dec are exact inverses.
// Method: a 6-round Feistel network on [0, M*M) with M = ceilSqrt(N), plus cycle walking.
export function makePermutation(N: bigint, key: string, rounds = 6): Permutation {
  if (typeof N !== "bigint" || N < 1n) throw new RangeError("N must be a bigint >= 1");
  const M = ceilSqrt(N);
  const seed = hashKey(key);
  const blocks = BigInt(Math.ceil(M.toString(2).length / 64) + 1);
  const fwd = (x: bigint): bigint => {
    let L = x / M, R = x % M;
    for (let i = 0; i < rounds; i++) [L, R] = [R, (L + roundFn(R, seed, i, M, blocks)) % M];
    return L * M + R;
  };
  const inv = (y: bigint): bigint => {
    let L = y / M, R = y % M;
    for (let i = rounds - 1; i >= 0; i--) [L, R] = [(R - roundFn(L, seed, i, M, blocks) + M) % M, L];
    return L * M + R;
  };
  const check = (v: bigint): void => {
    if (typeof v !== "bigint" || v < 0n || v >= N) throw new RangeError("value out of range");
  };
  return {
    N,
    enc(x) { check(x); let y = fwd(x); while (y >= N) y = fwd(y); return y; },
    dec(y) { check(y); let x = inv(y); while (x >= N) x = inv(x); return x; },
  };
}

// Mixed-radix ranking. digits[0] is the most significant digit.
export function spaceSize(radices: number[]): bigint {
  return radices.reduce((a, r) => a * BigInt(r), 1n);
}
export function rank(digits: number[], radices: number[]): bigint {
  if (digits.length !== radices.length) throw new RangeError("digit count mismatch");
  let n = 0n;
  for (let i = 0; i < radices.length; i++) {
    const d = BigInt(digits[i]), r = BigInt(radices[i]);
    if (d < 0n || d >= r) throw new RangeError("digit out of range");
    n = n * r + d;
  }
  return n;
}
export function unrank(n: bigint, radices: number[]): number[] {
  const out = new Array<number>(radices.length);
  for (let i = radices.length - 1; i >= 0; i--) {
    const r = BigInt(radices[i]);
    out[i] = Number(n % r);
    n /= r;
  }
  if (n !== 0n) throw new RangeError("value out of range");
  return out;
}

// Address codec: fixed-length lowercase base 36. One address per integer in [0, N).
export function addressLength(N: bigint): number {
  return (N - 1n).toString(36).length;
}
export function encodeAddress(x: bigint, N: bigint): string {
  if (typeof x !== "bigint" || x < 0n || x >= N) throw new RangeError("value out of range");
  return x.toString(36).padStart(addressLength(N), "0");
}
export function decodeAddress(s: string, N: bigint): bigint {
  if (!/^[0-9a-z]+$/.test(s) || s.length !== addressLength(N)) throw new RangeError("bad address");
  let x = 0n;
  for (const c of s) x = x * 36n + BigInt(parseInt(c, 36));
  if (x >= N) throw new RangeError("address past the end");
  return x;
}

// Uniform random integer in [0, N). Uses the Web Crypto API (browser and Node 22).
export function randomBelow(N: bigint): bigint {
  const bits = N.toString(2).length;
  const buf = new Uint8Array(Math.ceil(bits / 8));
  const mask = (1n << BigInt(bits)) - 1n;
  for (;;) {
    crypto.getRandomValues(buf);
    let v = 0n;
    for (const b of buf) v = (v << 8n) | BigInt(b);
    v &= mask;
    if (v < N) return v;
  }
}
