/**
 * A test that draws whole pages in every language and the pseudo-locale (en-XA): about 10 s on a
 * 2-core CI runner, measured 8 December, so it gets its own limit rather than the file's.
 */
export const SWEEP = 30_000;
