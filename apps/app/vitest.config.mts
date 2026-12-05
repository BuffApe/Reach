import { viewTests } from '@buffcore/ui/vitest';
import { coverage } from '../../vitest.shared.ts';

// Views in jsdom (docs/TESTING.md). Floors: when coverage rises, raise them in the same commit.
export default viewTests({
  // Hundreds of view tests on a busy machine (friction 58): the same room as the API's.
  testTimeout: 60_000,
  // The app's own tests, and the prototype's invariants over the store it is built from (C-143).
  include: ['**/*.{test,spec}.?(c|m)[jt]s?(x)', '../../prototype/invariants.test.ts'],
  coverage: coverage({ lines: 98, branches: 92, functions: 97, statements: 97 }),
});
