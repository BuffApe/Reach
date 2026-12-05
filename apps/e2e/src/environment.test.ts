import assert from 'node:assert/strict';
import { test } from 'node:test';
import { devTargets, requireFixtureMode } from './environment.ts';

test('defaults to the ape dev ports and accepts local overrides', () => {
  const defaults = devTargets({});
  assert.equal(defaults.api.origin, 'http://127.0.0.1:4700');
  assert.equal(defaults.app.origin, 'http://127.0.0.1:4702');
  assert.equal(defaults.admin.origin, 'http://127.0.0.1:4701');
  const local = devTargets({
    APE_API_URL: 'http://localhost:5000',
    APE_APP_URL: 'https://[::1]:5002',
    APE_ADMIN_URL: 'http://127.0.0.2:5001',
  });
  assert.equal(local.api.origin, 'http://localhost:5000');
  assert.equal(local.app.origin, 'https://[::1]:5002');
  assert.equal(local.admin.origin, 'http://127.0.0.2:5001');
});

test('rejects nonlocal and malformed origins for every server', () => {
  for (const name of ['APE_API_URL', 'APE_APP_URL', 'APE_ADMIN_URL']) {
    for (const origin of [
      'https://example.test',
      'http://localhost.example.test:4700',
      'http://127.0.0.1@example.test:4700',
      'file://localhost',
      'http://localhost/path',
    ]) {
      assert.throws(() => devTargets({ [name]: origin }), new RegExp(name));
    }
  }
});

test('requires fixture AI and refuses staging and production', () => {
  assert.doesNotThrow(() => requireFixtureMode({ APE_ENV: 'development', APE_AI_MODE: 'fixture' }));
  assert.throws(() => requireFixtureMode({}), /APE_AI_MODE=fixture/);
  assert.throws(() => requireFixtureMode({ APE_AI_MODE: 'live' }), /APE_AI_MODE=fixture/);
  assert.throws(
    () => requireFixtureMode({ APE_ENV: 'production', APE_AI_MODE: 'fixture' }),
    /development/,
  );
  assert.throws(
    () => requireFixtureMode({ APE_ENV: 'staging', APE_AI_MODE: 'fixture' }),
    /development/,
  );
});
