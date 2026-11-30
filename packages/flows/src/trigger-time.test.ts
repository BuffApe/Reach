// @vitest-environment node
// When a flow that starts at a time starts for a person (C-066): once, every week, a day counted from a
// date, always on that person's own wall clock, across a clock change and across the date line.
import { describe, expect, it } from 'vitest';
import type { TimeSettings } from './trigger-settings.ts';
import { addDays, type NoTime, nextTime, type Occurrence } from './trigger-time.ts';

const once = (on: string, at = '09:00'): TimeSettings => ({ at, when: { kind: 'once', on } });
const weekly = (day: 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun', at = '09:00') =>
  ({ at, when: { kind: 'weekly', day } }) as TimeSettings;
const relative = (days: number, from: string | { data: string }, at = '09:00'): TimeSettings => ({
  at,
  when: { kind: 'relative', days, from },
});
/** The moment and the day of a time that comes; nothing for one that does not. */
const iso = (found: Occurrence | NoTime) => ('at' in found ? found.at.toISOString() : undefined);
const dayOf = (found: Occurrence | NoTime) => ('day' in found ? found.day : undefined);

describe('the time a flow starts at', () => {
  const NOW = new Date('2026-11-20T12:00:00Z');

  it('comes once, on the person’s own clock', () => {
    expect(iso(nextTime(once('2026-12-01'), 'America/Chicago', NOW, {}))).toBe(
      '2026-12-01T15:00:00.000Z',
    );
    expect(iso(nextTime(once('2026-12-01', '23:30'), 'Asia/Kolkata', NOW, {}))).toBe(
      '2026-12-01T18:00:00.000Z',
    );
    expect(dayOf(nextTime(once('2026-12-01'), 'UTC', NOW, {}))).toBe('2026-12-01');
  });

  it('never comes again once its day has passed, or its moment today has', () => {
    expect(nextTime(once('2026-11-19'), 'UTC', NOW, {})).toEqual({ none: 'passed' });
    expect(nextTime(once('2026-11-20', '11:59'), 'UTC', NOW, {})).toEqual({ none: 'passed' });
    expect(iso(nextTime(once('2026-11-20', '12:01'), 'UTC', NOW, {}))).toBe(
      '2026-11-20T12:01:00.000Z',
    );
  });

  it('comes every week, on the day of the week where the person is', () => {
    // 2026-11-20 is a Friday: the next Wednesday is the 25th.
    expect(dayOf(nextTime(weekly('wed'), 'America/Chicago', NOW, {}))).toBe('2026-11-25');
    // Noon UTC is 6 am in Chicago, so this Friday's 9 am has not come yet.
    expect(dayOf(nextTime(weekly('fri'), 'America/Chicago', NOW, {}))).toBe('2026-11-20');
    // The same time on the same day, asked again after it came, is the week after.
    const first = nextTime(weekly('fri'), 'America/Chicago', NOW, {}) as Occurrence;
    expect(iso(first)).toBe('2026-11-20T15:00:00.000Z');
    const second = nextTime(weekly('fri'), 'America/Chicago', first.at, {});
    expect(dayOf(second)).toBe('2026-11-27');
    expect(iso(second)).toBe('2026-11-27T15:00:00.000Z');
  });

  it('keeps the same hour on the clock across a clock change', () => {
    // New York springs forward on Sunday 2026-03-08: 9 am is 14:00 UTC before it and 13:00 UTC after.
    const before = nextTime(
      weekly('sun'),
      'America/New_York',
      new Date('2026-03-01T00:00:00Z'),
      {},
    ) as Occurrence;
    expect(iso(before)).toBe('2026-03-01T14:00:00.000Z');
    const after = nextTime(weekly('sun'), 'America/New_York', before.at, {});
    expect(iso(after)).toBe('2026-03-08T13:00:00.000Z');
  });

  it('is on the person’s own day where their day is already the next one', () => {
    // Kiritimati is 14 hours ahead: Monday 9 am there is Sunday 19:00 UTC.
    const found = nextTime(
      weekly('mon'),
      'Pacific/Kiritimati',
      new Date('2026-12-06T12:00:00Z'),
      {},
    );
    expect(dayOf(found)).toBe('2026-12-07');
    expect(iso(found)).toBe('2026-12-06T19:00:00.000Z');
  });

  it('counts days from a date the business names, before it or after it', () => {
    expect(iso(nextTime(relative(-3, '2026-12-10'), 'UTC', NOW, {}))).toBe(
      '2026-12-07T09:00:00.000Z',
    );
    expect(dayOf(nextTime(relative(-1, '2026-12-01'), 'UTC', NOW, {}))).toBe('2026-11-30');
    expect(dayOf(nextTime(relative(7, '2026-12-28'), 'UTC', NOW, {}))).toBe('2027-01-04');
    expect(nextTime(relative(-30, '2026-12-10'), 'UTC', NOW, {})).toEqual({ none: 'passed' });
  });

  it('counts days from a date each person has, as the caller gave it, and says when it did not', () => {
    const trial = relative(-2, { data: 'trialEnds' });
    expect(dayOf(nextTime(trial, 'UTC', NOW, { trialEnds: '2026-12-10' }))).toBe('2026-12-08');
    const bad: Record<string, string>[] = [{}, { trialEnds: 'soon' }, { trialEnds: '2026-13-45' }];
    for (const data of bad) {
      expect(nextTime(trial, 'UTC', NOW, data)).toEqual({ none: 'noDate' });
    }
  });

  it('moves a calendar day by whole days, across months and years', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDays('2024-03-01', -1)).toBe('2024-02-29');
  });
});
