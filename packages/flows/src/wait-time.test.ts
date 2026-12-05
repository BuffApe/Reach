// @vitest-environment node
// A wait until a time, their time (C-138): the next HH:MM on the person's own clock, on a weekday when
// it says so, with daylight saving the zone's own, as a time trigger counts it.
import { describe, expect, it } from 'vitest';
import { waitSettings } from './flow-contract.ts';
import { nextClock } from './trigger-time.ts';

const iso = (zone: string, at: string, weekdays: boolean, after: string) =>
  nextClock(zone, at, weekdays, new Date(after)).toISOString();

describe('a wait until a time, their time', () => {
  // Friday, 20 November 2026: 7 am in New York, 1 pm in Madrid.
  const FRIDAY = '2026-11-20T12:00:00Z';

  it('waits for today’s time when it is still to come, else tomorrow’s', () => {
    expect(iso('America/New_York', '09:00', false, FRIDAY)).toBe('2026-11-20T14:00:00.000Z');
    expect(iso('Europe/Madrid', '09:00', false, FRIDAY)).toBe('2026-11-21T08:00:00.000Z');
  });

  it('on weekdays only, a Saturday or a Sunday waits for Monday', () => {
    expect(iso('Europe/Madrid', '09:00', true, FRIDAY)).toBe('2026-11-23T08:00:00.000Z');
    // Friday at 5 pm in New York: Monday at 9.
    expect(iso('America/New_York', '09:00', true, '2026-11-20T22:00:00Z')).toBe(
      '2026-11-23T14:00:00.000Z',
    );
    expect(iso('America/New_York', '09:00', true, FRIDAY)).toBe('2026-11-20T14:00:00.000Z');
  });

  it('keeps 9 am on their clock across a clock change', () => {
    // Saturday 31 October, 4 pm in New York; the clocks go back on Sunday 1 November.
    const before = '2026-10-31T20:00:00Z';
    expect(iso('America/New_York', '09:00', false, before)).toBe('2026-11-01T14:00:00.000Z');
    expect(iso('America/New_York', '09:00', true, before)).toBe('2026-11-02T14:00:00.000Z');
    expect(iso('America/New_York', '09:00', false, '2026-10-30T12:00:00Z')).toBe(
      '2026-10-30T13:00:00.000Z',
    );
  });

  it('is a wait a flow keeps: a time of day, weekdays off unless said', () => {
    expect(waitSettings.parse({ at: '09:30' })).toEqual({ at: '09:30', weekdays: false });
    expect(waitSettings.parse({ at: '17:00', weekdays: true })).toEqual({
      at: '17:00',
      weekdays: true,
    });
    for (const at of ['9:00', '24:00', '12:60', 'noon']) {
      expect(waitSettings.safeParse({ at }).success, at).toBe(false);
    }
  });
});
