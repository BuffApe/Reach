// "Remind me if no reply" (C-116): when a reminder can fall and how it is said. Dates are built from
// the calendar in the machine's own zone and `now` is fixed, so none of it depends on today.
import { createI18n } from '@buffcore/i18n';
import { describe, expect, it } from 'vitest';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };
import { remindChoices, remindDates, sinceDay, stillAhead } from './inbox-remind.ts';
import { backAt } from './inbox-words.ts';

/** A Friday morning, in this machine's zone. */
const NOW = new Date(2026, 10, 20, 10, 0, 0).getTime();
const at8 = (month: number, day: number) => new Date(2026, month, day, 8, 0, 0).toISOString();
const translator = createI18n({ catalogs: [{ en, es }], locale: 'en' });
const t = translator.forLocale('en');

describe('when a reminder can fall', () => {
  it('offers 1 day, 3 days and a week, each at 8 AM, with when it would be', () => {
    const choices = remindChoices(t, 'en', NOW);
    expect(choices.map((c) => [c.id, c.label])).toEqual([
      [at8(10, 21), 'In 1 day'],
      [at8(10, 23), 'In 3 days'],
      [at8(10, 27), 'In a week'],
    ]);
    expect(choices[0]?.sub).toMatch(/^Tomorrow, 8:00\sAM$/u);
    expect(choices[1]?.sub).toMatch(/^Monday, 8:00\sAM$/u);
  });

  it('offers six days after those on "On a date", not a calendar', () => {
    expect(remindDates('en', NOW).map((c) => [c.id, c.label])).toEqual([
      [at8(10, 24), 'Tue, Nov 24'],
      [at8(10, 25), 'Wed, Nov 25'],
      [at8(10, 26), 'Thu, Nov 26'],
      [at8(10, 30), 'Mon, Nov 30'],
      [at8(11, 1), 'Tue, Dec 1'],
      [at8(11, 4), 'Fri, Dec 4'],
    ]);
  });

  it('falls on the calendar day, so a clock change does not move it', () => {
    // The Friday before the clocks go back in the US, and the one after: each choice is still 8 AM.
    for (const now of [new Date(2026, 9, 30, 10).getTime(), new Date(2026, 10, 6, 10).getTime()]) {
      for (const choice of remindChoices(t, 'en', now)) {
        const at = new Date(choice.id);
        expect([at.getHours(), at.getMinutes()]).toEqual([8, 0]);
      }
    }
  });
});

describe('how a reminder is said', () => {
  it('says today and tomorrow in words, a weekday, and the date a week or more away', () => {
    expect(backAt(t, 'en', new Date(2026, 10, 20, 17).toISOString(), NOW)).toMatch(
      /^Today, 5:00\sPM$/u,
    );
    expect(backAt(t, 'en', at8(10, 21), NOW)).toMatch(/^Tomorrow, 8:00\sAM$/u);
    // One pattern (INBOX-08): the day, a comma, the hour, never "Wednesday 8:00 AM".
    expect(backAt(t, 'en', at8(10, 25), NOW)).toMatch(/^Wednesday, 8:00\sAM$/u);
    expect(backAt(t, 'en', at8(10, 30), NOW)).toMatch(/^Monday, Nov 30, 8:00\sAM$/u);
  });

  it('counts days in the zone it is said in', () => {
    // 3 AM UTC on Saturday is still Friday evening in New York.
    const friday = Date.parse('2026-11-20T15:00:00Z');
    expect(backAt(t, 'en', '2026-11-21T03:00:00Z', friday, 'America/New_York')).toMatch(
      /^Today, 10:00\sPM$/u,
    );
    expect(backAt(t, 'en', '2026-11-21T03:00:00Z', friday, 'UTC')).toMatch(/^Tomorrow, 3:00\sAM$/u);
  });

  it('is in her language', () => {
    const spanish = translator.forLocale('es');
    expect(backAt(spanish, 'es', at8(10, 21), NOW)).toMatch(/^Mañana, 8:00/u);
    expect(backAt(spanish, 'es', at8(10, 25), NOW)).toMatch(/^miércoles, 8:00/u);
  });

  it('names the day no one answered: the weekday this week, else the date', () => {
    expect(sinceDay('en', at8(10, 17), NOW)).toBe('Tuesday');
    expect(sinceDay('en', at8(10, 20), NOW)).toBe('Friday');
    expect(sinceDay('en', at8(10, 10), NOW)).toBe('Nov 10');
  });

  it('lets go of a time that went by while it sat in Drafts', () => {
    expect(stillAhead(at8(10, 23), NOW)).toBe(at8(10, 23));
    expect(stillAhead(at8(10, 2), NOW)).toBeNull();
    expect(stillAhead(null, NOW)).toBeNull();
  });
});
