import { defineConfig } from 'vitest/config';
import { coverage, maxWorkers } from '../../vitest.shared.ts';

export default defineConfig({
  test: {
    maxWorkers,
    // Each test file creates and drops its own database: give setup room when the machine is busy.
    testTimeout: 60_000,
    hookTimeout: 60_000,
    // Floors (docs/TESTING.md): when coverage rises, raise them in the same commit.
    coverage: coverage({ lines: 98, branches: 90, functions: 95, statements: 96 }),
  },
});
