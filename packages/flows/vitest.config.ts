import { defineConfig } from 'vitest/config';
import { coverage, maxWorkers } from '../../vitest.shared.ts';

export default defineConfig({
  test: {
    maxWorkers,
    // Each test file creates and drops its own database: give setup room when the machine is busy.
    hookTimeout: 60_000,
    // Several files open apps of their own at once; a test that opens one, or makes many people, needs room too.
    testTimeout: 60_000,
    // Floors: set from the first full run's numbers; when coverage rises, raise them in the same commit.
    coverage: coverage({ lines: 100, branches: 96, functions: 100, statements: 99 }),
  },
});
