// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { waitlistDeliveryRef } from './waitlist-mail.ts';
import { confirmInLine, signupReason, type WaitlistReason } from './waitlist-rank.ts';

const row = (id: string, reason: WaitlistReason | null = null) => ({
  id,
  reason,
  friends: 0,
  placesMoved: 0,
});

it('gives each delivery a Channels reference that is stable across retries', () => {
  const first = waitlistDeliveryRef('waitlist:invite:batch:0', 'first');
  expect(first).toMatch(/^flow-run-[0-9a-f-]{36}-0$/);
  expect(waitlistDeliveryRef('waitlist:invite:batch:0', 'first')).toBe(first);
  expect(waitlistDeliveryRef('waitlist:invite:batch:0', 'second')).not.toBe(first);
});

describe('waitlist order', () => {
  it('inserts at confirmation and moves a referring friend five actual places', () => {
    const referrer = row('referrer');
    const line = [...Array.from({ length: 7 }, (_, i) => row(String(i))), referrer];
    confirmInLine(line, row('friend'), referrer.id, true);
    expect(line.indexOf(referrer)).toBe(2);
    expect(referrer).toMatchObject({ friends: 1, placesMoved: 5 });
    confirmInLine(line, row('another'), referrer.id, true);
    expect(line[0]).toBe(referrer);
    expect(referrer).toMatchObject({ friends: 2, placesMoved: 7 });
  });

  it('keeps flagged addresses behind everyone else, and allows confirmation order', () => {
    const risky = row('risky', 'device');
    const line = [row('first'), row('second'), row('throwaway', 'throwaway'), risky];
    confirmInLine(line, row('clean'), risky.id, true);
    expect(line.map((r) => r.id)).toEqual(['first', 'second', 'clean', 'risky', 'throwaway']);
    const withoutBoost = row('last', 'burst');
    confirmInLine(line, withoutBoost, 'second', false);
    expect(line[1]).toMatchObject({ id: 'second', friends: 1, placesMoved: 0 });
    expect(line.at(-1)).toBe(withoutBoost);
  });

  it('classifies disposable email, a repeated device and a workspace burst in that order', () => {
    expect(signupReason('example@mailinator.com', 9, 99)).toBe('throwaway');
    expect(signupReason('example@example.test', 3, 15)).toBe('device');
    expect(signupReason('example@example.test', 2, 15)).toBe('burst');
    expect(signupReason('example@example.test', 2, 14)).toBeNull();
  });
});
