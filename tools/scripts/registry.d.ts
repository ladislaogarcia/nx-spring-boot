/**
 * Ambient global holding the stop callback returned by `@nx/js`
 * `startLocalRegistry`, assigned in `start-local-registry.ts` and consumed
 * in `stop-local-registry.ts`. Declared as the global variable itself (not
 * as a function) so both scripts type-check against the same contract.
 */
declare global {
  var stopLocalRegistry: (() => void) | undefined;
}

export {};
