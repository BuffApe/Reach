// The times "Snooze" offers: this afternoon, tomorrow morning and Monday morning, each once.
import { describe, expect, it } from 'vitest';
import { snoozeTimes, whenShort } from './inbox-words.ts';

/** A moment by the device's own calendar, as the sheet reads it. */
const local = (year: number, month: number, day: number, hour: number) =>
  new Date(year, month - 1, day, hour).getTime();

describe('the times Snooze offers', () => {
  it('on a weekday: in three hours, tomorrow at 8 and Monday at 8', () => {
    const wednesday = local(2026, 11, 18, 10);
    expect(snoozeTimes(wednesday)).toEqual(
      [local(2026, 11, 18, 13), local(2026, 11, 19, 8), local(2026, 11, 23, 8)].map((ms) =>
        new Date(ms).toISOString(),
      ),
    );
  });

  it('on a Sunday, tomorrow is Monday, so Monday is offered once', () => {
    const sunday = local(2026, 11, 22, 10);
    expect(snoozeTimes(sunday)).toEqual(
      [local(2026, 11, 22, 13), local(2026, 11, 23, 8)].map((ms) => new Date(ms).toISOString()),
    );
  });

  it('on a Monday, Monday means next week', () => {
    const monday = local(2026, 11, 23, 10);
    expect(snoozeTimes(monday).at(-1)).toBe(new Date(local(2026, 11, 30, 8)).toISOString());
  });
});

describe('a moment said short (START-23)', () => {
  // Noon on Nov 18, 2026 in New York, the zone the moments are said in.
  const now = Date.parse('2026-11-18T17:00:00Z');
  const zone = 'America/New_York';

  it('says today’s as the hour, this year’s as the day and the hour, an older one as its day', () => {
    expect(whenShort('en', '2026-11-18T14:02:00Z', now, zone)).toBe('9:02 AM');
    expect(whenShort('en', '2026-11-14T14:02:00Z', now, zone)).toBe('Nov 14, 9:02 AM');
    expect(whenShort('en', '2025-11-14T14:02:00Z', now, zone)).toBe('Nov 14, 2025');
  });

  it('decides the day in the zone it is said in, and speaks the reader’s language', () => {
    // 2 AM in London on the 19th is still the 18th in New York.
    expect(whenShort('en', '2026-11-19T02:00:00Z', now, zone)).toBe('9:00 PM');
    expect(whenShort('es', '2026-11-14T14:02:00Z', now, zone)).toBe('14 nov, 9:02');
  });
});
