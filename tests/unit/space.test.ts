import { expect, it } from 'vitest';
import { decodeAddress, encodeAddress, makePermutation } from '../../src/core/babel-core';
import { N, random, read, search } from '../../src/space';
import { decode } from '../../src/selfies';

const perm = makePermutation(N, 'chemical-babel-v1');

it('the 10 vectors of section 3', () => {
  expect(N).toBe(1267650600228229401496703205376n);
  expect(perm.enc(0n)).toBe(117795002386991860053660965293n);
  expect(perm.enc(1n)).toBe(4592854011546935616802245993n);
  expect(perm.dec(0n)).toBe(1064640101347093222898484434060n);
  expect(perm.enc(N - 1n)).toBe(977986617964055335137480199249n);
  expect(encodeAddress(N - 1n, N)).toBe('3ewfdnca0n6ld1ggvfgf');
  expect(() => decodeAddress('3ewfdnca0n6ld1ggvfgg', N)).toThrow(RangeError);
  expect(decode(read('00000000000000000000'))).toBe('B#B');
  expect(decode(read('0z3se6e9yl94yj5ynxjb'))).toBe('CC(=O)NC1=CC=C(O)C=C1');
  expect(decode(read('27ze5m24y4v4psdvgl07'))).toBe('');
});

it('search(read(a)) === a for 1,000 random addresses', () => {
  for (let i = 0; i < 1000; i++) {
    const a = random();
    expect(search(read(a))).toBe(a);
  }
});
