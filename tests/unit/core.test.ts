import { describe, expect, it } from 'vitest';
import { addressLength, encodeAddress, hashKey, makePermutation, mix64, randomBelow } from '../../src/core/babel-core';
import { N } from '../../src/space';

describe('babel-core vectors', () => {
  it('mix64 and hashKey', () => {
    expect(mix64(0n)).toBe(0xe220a8397b1dcdafn);
    expect(mix64(1n)).toBe(0x910a2dec89025cc1n);
    expect(hashKey('test-v1')).toBe(0x798e563176ac2f47n);
  });
  it('permutation of 1000', () => {
    const p = makePermutation(1000n, 'test-v1');
    expect(Array.from({ length: 10 }, (_, i) => Number(p.enc(BigInt(i))))).toEqual([881, 272, 897, 591, 25, 652, 152, 35, 17, 321]);
    expect(p.dec(0n)).toBe(226n);
    expect(p.enc(999n)).toBe(831n);
  });
  it('permutation of 8.4e17', () => {
    const M = 840000000000000000n;
    const p = makePermutation(M, 'test-v1');
    expect(p.enc(0n)).toBe(645667473203934497n);
    expect(p.enc(1n)).toBe(163597739385401269n);
    expect(p.enc(M - 1n)).toBe(567739752431911675n);
    expect(p.dec(0n)).toBe(739639797146947440n);
    expect(addressLength(M)).toBe(12);
    expect(encodeAddress(M - 1n, M)).toBe('6dqz5cpupg5b');
  });
  it('permutation of 2^512', () => {
    expect(makePermutation(2n ** 512n, 'test-v1').enc(0n).toString(16)).toBe(
      '41d1e15756fed8dfc5536a63737b54e1a99dc16e65199d838fc3737160ee039e3dd9133436fce850662e3fdb0fccc9a51695f8db3a8a4b00c6ce2ffdf3708fa4');
  });
});

describe('babel-core properties', () => {
  it('enc is a bijection and dec inverts it for each N from 1 to 400', () => {
    for (let n = 1n; n <= 400n; n++) {
      const p = makePermutation(n, 'test-v1');
      const seen = new Set<bigint>();
      for (let x = 0n; x < n; x++) {
        const y = p.enc(x);
        seen.add(y);
        expect(p.dec(y)).toBe(x);
      }
      expect(seen.size).toBe(Number(n));
    }
  });
  it('dec(enc(x)) and enc(dec(x)) equal x for 200 random x at the app N', () => {
    const p = makePermutation(N, 'chemical-babel-v1');
    for (let i = 0; i < 200; i++) {
      const x = randomBelow(N);
      expect(p.dec(p.enc(x))).toBe(x);
      expect(p.enc(p.dec(x))).toBe(x);
    }
  });
});
