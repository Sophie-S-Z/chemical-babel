import { makePermutation, rank, unrank, spaceSize, encodeAddress, decodeAddress, randomBelow } from './core/babel-core';
import { LENGTH } from './selfies';
export const RADICES: number[] = new Array(LENGTH).fill(32);
export const N = spaceSize(RADICES);
const perm = makePermutation(N, 'chemical-babel-v1');
export const read = (address: string): number[] => unrank(perm.enc(decodeAddress(address, N)), RADICES);
export const search = (digits: number[]): string => encodeAddress(perm.dec(rank(digits, RADICES)), N);
export const random = (): string => encodeAddress(randomBelow(N), N);
export const addressOfIndex = (x: bigint): string => encodeAddress(x, N);
