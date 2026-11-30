import { defineConfig } from 'vitest/config';
import { coverage, maxWorkers } from '../../vitest.shared.ts';

export default defineConfig({
  test: {
    maxWorkers,
    // Each test file creates and drops its own database: give setup room when the machine is busy.
    hookTimeout: 60_000,
    testTimeout: 60_000,
    // Floors: set from the first run's numbers; when coverage rises, raise them in the same commit.
    coverage: coverage({ lines: 100, branches: 90, functions: 100, statements: 96 }),
  },
});
