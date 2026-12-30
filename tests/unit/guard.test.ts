import { expect, it, vi } from 'vitest';
import { engineStopped, safeCall } from '../../src/guard';

it('safeCall returns the fallback, stops the engine, and makes no more calls', () => {
  const onStop = vi.fn();
  expect(engineStopped()).toBe(false);
  expect(safeCall(() => { throw new Error('boom'); }, 'fallback', onStop)).toBe('fallback');
  expect(engineStopped()).toBe(true);
  expect(onStop).toHaveBeenCalledTimes(1);
  const fn = vi.fn(() => 'value');
  expect(safeCall(fn, 'fallback', onStop)).toBe('fallback');
  expect(fn).not.toHaveBeenCalled();
  expect(onStop).toHaveBeenCalledTimes(1);
});
