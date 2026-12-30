// guard.ts: one place for the try/catch around each engine call.
// If a call throws, the engine state becomes Stopped: onStop runs one time and each later call returns its fallback.
let stopped = false;
export const engineStopped = (): boolean => stopped;
export function safeCall<T>(fn: () => T, fallback: T, onStop: (error: unknown) => void): T {
  if (stopped) return fallback;
  try {
    return fn();
  } catch (error) {
    stopped = true;
    onStop(error);
    return fallback;
  }
}
