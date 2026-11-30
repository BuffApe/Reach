// @vitest-environment node
import { MARKUP_PERCENT as channels } from 'channels-extension/markup';
import { MARKUP_PERCENT as flows } from 'flows-extension/markup';
import { MARKUP_PERCENT as reach } from 'reach-extension/markup';
import { describe, expect, it } from 'vitest';

/**
 * C-122 (Q19): extensions don't import one another, so `flows`, `channels` and `reach` each keep the
 * markup. Every price reads its package's own copy; this pins the copies equal, at 20%.
 */
describe('the markup in each package', () => {
  it('is the same 20% in flows, channels and reach', () => {
    expect([flows, channels, reach]).toEqual([20, 20, 20]);
  });
});
