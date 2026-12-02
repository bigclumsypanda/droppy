/** Shared deterministic budget for generated tests; fast-check reports the seed on failure. */
export const PROPERTY_TEST_OPTIONS = {
  numRuns: 40,
  seed: 20260906,
  endOnFailure: true,
} as const;
