import { viewTests } from '@buffcore/ui/vitest';
import { coverage, maxWorkers } from '../../vitest.shared.ts';

export default viewTests({
  maxWorkers,
  hookTimeout: 60_000,
  testTimeout: 60_000,
  // Floors: when coverage rises, raise them in the same commit.
  coverage: coverage({ lines: 99, branches: 94, functions: 100, statements: 98 }),
});
