// Quiet hours (C-061): 9 pm to 8 am where the person is, and when a held send may go.
import { describe, expect, it } from 'vitest';
import { quietHours } from './quiet.ts';

const at = (iso: string) => new Date(iso);
const until = (zone: string, iso: string) => quietHours(zone, at(iso)).until?.toISOString();

describe('quiet hours', () => {
  it('lets a send go in the day', () => {
    // Noon in New York in July.
    expect(quietHours('America/New_York', at('2026-07-15T16:00:00Z'))).toEqual({
      quiet: false,
      until: null,
    });
  });

  it('holds from 9 pm and from midnight until the next 8 am, to the second', () => {
    expect(quietHours('America/New_York', at('2026-07-15T00:59:59Z')).quiet).toBe(false); // 8:59:59 pm
    expect(until('America/New_York', '2026-07-15T01:00:00Z')).toBe('2026-07-15T12:00:00.000Z'); // 9 pm
    expect(until('America/New_York', '2026-07-15T04:00:00Z')).toBe('2026-07-15T12:00:00.000Z'); // midnight
    expect(until('America/New_York', '2026-07-15T11:59:59Z')).toBe('2026-07-15T12:00:00.000Z'); // 7:59:59 am
    expect(quietHours('America/New_York', at('2026-07-15T12:00:00Z')).quiet).toBe(false); // 8 am
  });

  it('reads the clock where the person is, not where the business is', () => {
    const moment = '2026-07-15T03:00:00Z';
    expect(until('America/New_York', moment)).toBe('2026-07-15T12:00:00.000Z'); // 11 pm
    expect(until('Europe/Madrid', moment)).toBe('2026-07-15T06:00:00.000Z'); // 5 am
    expect(quietHours('America/Los_Angeles', at(moment)).quiet).toBe(false); // 8 pm
  });

  it('works for a zone that is not a whole hour from UTC', () => {
    // 9:30 pm in Mumbai (UTC+5:30), so 8 am the next day is 02:30 UTC.
    expect(until('Asia/Kolkata', '2026-07-15T16:00:00Z')).toBe('2026-07-16T02:30:00.000Z');
  });

  it('carries the morning past the end of a month and a year', () => {
    expect(until('America/New_York', '2026-08-01T03:00:00Z')).toBe('2026-08-01T12:00:00.000Z');
    expect(until('America/New_York', '2026-08-01T02:00:00Z')).toBe('2026-08-01T12:00:00.000Z');
    // 11 pm on 31 December in New York (EST) is 8 am on 1 January, 13:00 UTC.
    expect(until('America/New_York', '2027-01-01T04:00:00Z')).toBe('2027-01-01T13:00:00.000Z');
  });

  it('follows a clock change: 8 am is 8 am on the wall, whatever the offset becomes', () => {
    // Spring forward (8 March 2026): 11 pm on the 7th is EST, 8 am on the 8th is EDT.
    expect(until('America/New_York', '2026-03-08T04:00:00Z')).toBe('2026-03-08T12:00:00.000Z');
    // Fall back (1 November 2026): 11 pm on 31 October is EDT, 8 am on 1 November is EST.
    expect(until('America/New_York', '2026-11-01T03:00:00Z')).toBe('2026-11-01T13:00:00.000Z');
  });
});
