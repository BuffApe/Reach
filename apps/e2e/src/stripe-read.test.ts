import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CONNECT_AND_TURN_ON_MS, READ_EVERY_MS, waitClearOfRead } from './stripe-read.ts';

const mark = Date.parse('2026-12-03T14:05:00Z');

test('waits past a read that is due before connecting and turning on can finish', () => {
  assert.equal(waitClearOfRead(mark - 30_000), 35_000);
  assert.equal(waitClearOfRead(mark - 1), 5_001);
});

test('goes at once when the next read is further off', () => {
  assert.equal(waitClearOfRead(mark), 0);
  assert.equal(waitClearOfRead(mark + 1_000), 0);
  assert.equal(waitClearOfRead(mark - CONNECT_AND_TURN_ON_MS), 0);
});

test('lands clear of the next read after waiting', () => {
  for (const at of [mark - 59_999, mark - 20_000, mark - 1]) {
    const after = at + waitClearOfRead(at);
    assert.ok(READ_EVERY_MS - (after % READ_EVERY_MS) >= CONNECT_AND_TURN_ON_MS);
  }
});
