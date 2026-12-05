import assert from 'node:assert/strict';
import { test } from 'node:test';
import { keepsSeed } from './setup.ts';

test('seeds by default, reading only mail written from now', () => {
  const env: NodeJS.ProcessEnv = { REACH_E2E_SEED_STARTED_AT: '5' };
  assert.equal(keepsSeed(env, 1_000_000), false);
  assert.equal(env.REACH_E2E_SEED_STARTED_AT, '1000000');
});

test('keeps the seed made before ape dev with REACH_E2E_KEEP_SEED=1, reading the last hour or the time given', () => {
  const env: NodeJS.ProcessEnv = { REACH_E2E_KEEP_SEED: '1' };
  assert.equal(keepsSeed(env, 10_000_000), true);
  assert.equal(env.REACH_E2E_SEED_STARTED_AT, String(10_000_000 - 3_600_000));
  const given: NodeJS.ProcessEnv = { REACH_E2E_KEEP_SEED: '1', REACH_E2E_SEED_STARTED_AT: '42' };
  assert.equal(keepsSeed(given, 10_000_000), true);
  assert.equal(given.REACH_E2E_SEED_STARTED_AT, '42');
});
