import { viewTests } from '@buffcore/ui/vitest';
import { coverage } from '../../vitest.shared.ts';

// Views in jsdom (docs/TESTING.md). Floors: when coverage rises, raise them in the same commit.
export default viewTests({
  coverage: coverage({ lines: 99, branches: 98, functions: 99, statements: 99 }),
});
