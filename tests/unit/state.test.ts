import { expect, it } from 'vitest';
import { formatFragment, parseFragment, ruleOfFiveText } from '../../src/state';

it.each([
  ['#a=0z3se6e9yl94yj5ynxjb', { a: '0z3se6e9yl94yj5ynxjb' }],
  ['#a=0Z3SE6E9YL94YJ5YNXJB&c=C2', { a: '0z3se6e9yl94yj5ynxjb', c: 'c2' }],
  ['#c=c9&a=abc&x=1', { a: 'abc' }],
  ['', {}],
  ['#', {}],
  ['#a=', {}],
  ['#c=c2', { c: 'c2' }],
  ['#a=%30z3se6e9yl94yj5ynxjb', { a: '0z3se6e9yl94yj5ynxjb' }],
  ['#a=abc&a=def', { a: 'abc' }],
  ['#a=+abc+&c=c1', { a: 'abc' }],
  ['#c=c3&c=c4', { c: 'c3' }],
  ['a=abc', { a: 'abc' }],
])('parseFragment(%j)', (hash, expected) => {
  expect(parseFragment(hash)).toEqual(expected);
});

it('formatFragment', () => {
  expect(formatFragment({ a: 'abc' })).toBe('#a=abc');
  expect(formatFragment({ a: 'abc', c: 'c2' })).toBe('#a=abc&c=c2');
});

it('ruleOfFiveText', () => {
  expect(ruleOfFiveText([])).toBe('Passes');
  expect(ruleOfFiveText(['cLogP above 5'])).toBe('1 violation: cLogP above 5');
  expect(ruleOfFiveText(['weight above 500', 'cLogP above 5'])).toBe('2 violations: weight above 500, cLogP above 5');
});
