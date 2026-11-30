// @vitest-environment node
import { expect, it } from 'vitest';
import { OPERATIONS_ZONE, periodRange, startOfDay } from './zone.ts';

// C-129: a period counts its days in one named zone, Eastern Time, whatever the server's own.

it('names Eastern Time as the one zone', () => {
  expect(OPERATIONS_ZONE).toBe('America/New_York');
});

it('begins a day at midnight on the wall in the zone, before and after daylight saving ends', () => {
  // November 1 begins in summer time (UTC-4); November 12 in winter time (UTC-5).
  expect(startOfDay(OPERATIONS_ZONE, 2026, 11, 1).toISOString()).toBe('2026-11-01T04:00:00.000Z');
  expect(startOfDay(OPERATIONS_ZONE, 2026, 11, 12).toISOString()).toBe('2026-11-12T05:00:00.000Z');
  // The calendar carries a day or a month that runs over.
  expect(startOfDay(OPERATIONS_ZONE, 2026, 12, 0).toISOString()).toBe('2026-11-30T05:00:00.000Z');
  expect(startOfDay(OPERATIONS_ZONE, 2026, 0, 1).toISOString()).toBe('2025-12-01T05:00:00.000Z');
});

it('counts this month, the last 7 days (today the seventh) and last month in the zone', () => {
  const now = new Date('2026-11-18T14:20:00Z');
  expect(periodRange('month', now)).toEqual({
    from: '2026-11-01T04:00:00.000Z',
    to: now.toISOString(),
  });
  expect(periodRange('week', now)).toEqual({
    from: '2026-11-12T05:00:00.000Z',
    to: now.toISOString(),
  });
  expect(periodRange('last-month', now)).toEqual({
    from: '2026-10-01T04:00:00.000Z',
    to: '2026-11-01T04:00:00.000Z',
  });
});

it('puts a late evening in Eastern Time on its own day, not the next day in UTC', () => {
  // 9 PM on the 17th in New York is already the 18th in UTC: the week still starts on the 11th.
  const now = new Date('2026-11-18T02:00:00Z');
  expect(periodRange('week', now).from).toBe('2026-11-11T05:00:00.000Z');
});

it('goes back across a year, and across the day daylight saving starts', () => {
  expect(periodRange('last-month', new Date('2027-01-10T12:00:00Z')).from).toBe(
    '2026-12-01T05:00:00.000Z',
  );
  // March 8, 2026 is the 23-hour day: the week of March 10 starts March 4, in winter time.
  expect(periodRange('week', new Date('2026-03-10T12:00:00Z')).from).toBe(
    '2026-03-04T05:00:00.000Z',
  );
  expect(periodRange('month', new Date('2026-03-10T12:00:00Z')).from).toBe(
    '2026-03-01T05:00:00.000Z',
  );
  // March is a month of two offsets: it begins in winter time and ends in summer time.
  expect(periodRange('last-month', new Date('2026-04-10T12:00:00Z'))).toEqual({
    from: '2026-03-01T05:00:00.000Z',
    to: '2026-04-01T04:00:00.000Z',
  });
});
