import { describe, expect, it } from 'vitest';
import { dayTime, listOf, sameYear } from './formats.ts';

const now = Date.parse('2026-11-18T14:00:00Z');
const zone = 'America/New_York';

describe('dayTime', () => {
  it('says this year’s day without its year, and another year’s with it', () => {
    expect(dayTime('en', '2026-11-15T15:10:00Z', now, { timeZone: zone })).toBe('Nov 15');
    expect(dayTime('en', '2025-11-15T15:10:00Z', now, { timeZone: zone })).toBe('Nov 15, 2025');
    expect(dayTime('es', '2026-11-15T15:10:00Z', now, { timeZone: zone })).toBe('15 nov');
    expect(dayTime('es', '2025-11-15T15:10:00Z', now, { timeZone: zone })).toBe('15 nov 2025');
  });

  it('adds the hour with `time`, still with the year only when it differs', () => {
    const at = '2026-11-17T16:20:00Z';
    expect(dayTime('en', at, now, { time: true, timeZone: zone })).toBe('Nov 17, 11:20 AM');
    expect(dayTime('en', '2025-11-17T16:20:00Z', now, { time: true, timeZone: zone })).toBe(
      'Nov 17, 2025, 11:20 AM',
    );
    expect(dayTime('es', at, now, { time: true, timeZone: zone })).toBe('17 nov, 11:20');
  });

  it('always says the year without a now, and takes a moment as a number', () => {
    expect(dayTime('en', '2026-11-15T15:10:00Z', undefined, { timeZone: zone })).toBe(
      'Nov 15, 2026',
    );
    expect(dayTime('en', Date.parse('2026-11-15T15:10:00Z'), now, { timeZone: zone })).toBe(
      'Nov 15',
    );
  });

  it('compares the years in the zone it is said in', () => {
    // 3 AM on January 1 in UTC is still December 31 in New York.
    const newYear = Date.parse('2027-01-01T03:00:00Z');
    const eve = '2026-12-31T22:00:00Z';
    expect(sameYear(eve, newYear, zone)).toBe(true);
    expect(sameYear(eve, newYear, 'UTC')).toBe(false);
    expect(dayTime('en', eve, newYear, { timeZone: zone })).toBe('Dec 31');
    expect(dayTime('en', eve, newYear, { timeZone: 'UTC' })).toBe('Dec 31, 2026');
  });
});

describe('listOf', () => {
  it('joins names and addresses as her language does', () => {
    expect(listOf(['Maya', 'Sam', 'Leo'], 'en')).toBe('Maya, Sam, and Leo');
    expect(listOf(['hello@', 'support@'], 'en')).toBe('hello@ and support@');
    expect(listOf(['Maya', 'Sam', 'Leo'], 'es')).toBe('Maya, Sam y Leo');
    expect(listOf(['Maya'], 'en')).toBe('Maya');
    expect(listOf([], 'en')).toBe('');
  });
});
