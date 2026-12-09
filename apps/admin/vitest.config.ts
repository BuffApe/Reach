import { viewTests } from '@buffcore/ui/vitest';
import { coverage } from '../../vitest.shared.ts';

// Views in jsdom (docs/TESTING.md). Floors: when coverage rises, raise them in the same commit.
// 15 s a test: on a 2-core CI runner the slowest page test took 4 s (8 December), too near the
// default 5 s; the language sweeps take their own limit (src/test-time.ts).
export default viewTests({
  testTimeout: 15_000,
  coverage: coverage({ lines: 99, branches: 98, functions: 99, statements: 99 }),
});
