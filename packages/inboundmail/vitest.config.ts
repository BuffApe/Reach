import { defineConfig } from 'vitest/config';
import { coverage, maxWorkers } from '../../vitest.shared.ts';

export default defineConfig({
  test: {
    maxWorkers,
    // Each test file creates and drops its own database: give setup room when the machine is busy.
    hookTimeout: 60_000,
    testTimeout: 60_000,
    // Floors: the first full run's numbers (95.65 / 89.47 / 100 / 92), rounded down.
    coverage: coverage({ lines: 95, branches: 89, functions: 100, statements: 92 }),
  },
});
