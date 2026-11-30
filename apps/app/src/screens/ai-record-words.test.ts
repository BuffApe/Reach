import { createI18n } from '@buffcore/i18n';
import { describe, expect, it } from 'vitest';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };
import {
  daysOf,
  fourOf,
  type Listed,
  offOf,
  timeOf,
  weekOf,
  weekStart,
} from './ai-record-words.ts';
import { aiShownOf } from './inbox-ai-props.ts';
import type { Member } from './inbox-data.ts';

const t = createI18n({ catalogs: [{ en, es }], locale: 'en' }).forLocale('en');
const maya: Member = { id: 'u1', name: 'Maya Ortiz', first: 'Maya', role: 'owner' };
const sam: Member = { id: 'u2', name: 'Sam Okafor', first: 'Sam', role: 'teammate' };
const local = (month: number, day: number, hour = 0, minute = 0) =>
  new Date(2026, month, day, hour, minute).toISOString();
/** Thursday, 26 November 2026, 3 PM, wherever the test runs. */
const NOW = new Date(2026, 10, 26, 15, 0).getTime();

type Item = Listed['items'][number];
const item = (over: Partial<Item> = {}): Item => ({
  id: 'r1',
  purpose: 'decide',
  conversationId: 'c1',
  name: 'Tomas Reyes',
  kind: 'sales-lead',
  flag: null,
  followUp: false,
  used: 'Asks about the plan.',
  result: 'sorted',
  sentBy: null,
  holder: null,
  costMicros: 500,
  at: local(10, 26, 8, 41),
  ...over,
});

describe('where her week starts', () => {
  it('is Monday at midnight, from any day of the week', () => {
    const monday = local(10, 23);
    for (const day of [23, 24, 25, 26, 27, 28, 29]) {
      expect(weekStart(new Date(2026, 10, day, 15).getTime())).toBe(monday);
    }
    // The next Monday starts the next week.
    expect(weekStart(new Date(2026, 10, 30, 0, 5).getTime())).toBe(local(10, 30));
  });
});

describe('what a cost says', () => {
  it('has four decimals, so a sort and a draft line up, through Intl', () => {
    expect(fourOf('en', 200)).toBe('$0.0002');
    expect(fourOf('en', 4_000)).toBe('$0.0040');
    expect(fourOf('en', 51_600)).toBe('$0.0516');
    expect(fourOf('es', 4_000)).toMatch(/0,0040/);
  });
});

describe('the rows by day', () => {
  const days = (items: Item[], me = maya) => daysOf(t, 'en', items, [maya, sam], me, NOW);

  it('groups by Today, Yesterday and the weekday, keeping the order given', () => {
    const got = days([
      item({ id: 'a' }),
      item({ id: 'b', at: local(10, 26, 8, 0) }),
      item({ id: 'c', at: local(10, 25, 15, 0) }),
      item({ id: 'd', at: local(10, 20, 9, 0) }),
    ]);
    expect(got.map((d) => d.label)).toEqual(['Today', 'Yesterday', 'Friday, Nov 20']);
    expect(got.map((d) => d.rows.map((r) => r.id))).toEqual([['a', 'b'], ['c'], ['d']]);
  });

  it('says what a sort did, in the dial’s words', () => {
    const what = (over: Partial<Item>) => days([item(over)])[0]?.rows[0]?.what;
    expect(what({})).toBe('Sorted as a sales lead');
    expect(what({ kind: 'billing' })).toBe('Sorted as money and refunds');
    expect(what({ kind: 'angry' })).toBe('Sorted as an angry message');
    expect(what({ kind: 'spam', result: 'filed' })).toBe('Filed in Spam');
    expect(what({ kind: 'notification', result: 'put-back' })).toBe('Filed in Done');
    expect(what({ result: 'unsure' })).toBe('Wasn’t sure what it is');
  });

  it('says a flag before the kind (C-075): the law, or a child', () => {
    const what = (over: Partial<Item>) => days([item(over)])[0]?.rows[0]?.what;
    expect(what({ flag: 'legal', kind: 'support' })).toBe('Marked as legal');
    expect(what({ flag: 'minor', kind: 'sales-lead' })).toBe('Marked as about a child');
    // Not sure, it says so and not the flag.
    expect(what({ flag: 'legal', result: 'unsure' })).toBe('Wasn’t sure what it is');
  });

  it('says a draft waiting on a dial that is Off is not offered', () => {
    const row = days([item({ purpose: 'write', kind: null, result: 'not-offered' })])[0]?.rows[0];
    expect(row).toMatchObject({ resultLabel: 'Held back: its dial is Off', result: 'not-offered' });
  });

  it('says what a draft did, and what it went on', () => {
    const draft = (over: Partial<Item>) =>
      days([item({ purpose: 'write', kind: null, used: 'From your help page', ...over })])[0]
        ?.rows[0];
    expect(draft({})?.what).toBe('Drafted a reply');
    expect(draft({ followUp: true })?.what).toBe('Drafted a follow-up');
    expect(draft({})?.used).toBe('From your help page');
    const failed = draft({ result: 'failed', used: '', costMicros: 0 });
    expect(failed).toMatchObject({
      what: 'Couldn’t draft a reply',
      used: 'Nothing was charged, and the mail is as it was.',
      cost: 'No charge',
      resultLabel: 'Didn’t work',
    });
    expect(draft({ result: 'failed', used: '', costMicros: 1_000 })?.used).toBe(
      'It wasn’t good enough to offer, so it was thrown away.',
    );
    // A sort with no reason of its own went on the mail itself.
    expect(days([item({ used: '' })])[0]?.rows[0]?.used).toBe('The mail itself.');
  });

  it('says what became of it, and whose turn a waiting draft is', () => {
    const label = (over: Partial<Item>, me = maya) =>
      days([item({ purpose: 'write', kind: null, ...over })], me)[0]?.rows[0]?.resultLabel;
    expect(label({ result: 'waiting' })).toBe('Waiting for you');
    expect(label({ result: 'waiting', holder: 'u1' })).toBe('Waiting for you');
    expect(label({ result: 'waiting', holder: 'u2' })).toBe('Waiting for Sam');
    expect(label({ result: 'waiting', holder: 'u1' }, sam)).toBe('Waiting for Maya');
    expect(label({ result: 'sent', sentBy: 'u2' })).toBe('Sent by Sam');
    expect(label({ result: 'sent', sentBy: 'someone-gone' })).toBe('Sent by Someone');
    expect(label({ result: 'in-reply' })).toBe('In a reply');
    expect(label({ result: 'put-away' })).toBe('Put away');
    expect(label({ result: 'unsure', holder: 'u2' })).toBe('Left to Sam');
    expect(label({ result: 'put-back' })).toBe('Put back');
  });

  it('puts a mail it filed back only today, and only while its mail is there', () => {
    const undo = (over: Partial<Item>) => days([item({ result: 'filed', ...over })])[0]?.rows[0];
    expect(undo({})?.undo).toBe(true);
    expect(undo({ at: local(10, 25, 9) })?.undo).toBe(false);
    expect(undo({ conversationId: null })).toMatchObject({ undo: false, conv: undefined });
    expect(undo({ result: 'sorted' })?.undo).toBe(false);
  });

  it('times a row in her language, and gives each face a hue by name', () => {
    const [today] = days([item()]);
    expect(today?.rows[0]?.time).toBe(timeOf('en', local(10, 26, 8, 41)));
    expect(today?.rows[0]?.time).toMatch(/8:41/);
    const a = days([item({ name: 'Tomas Reyes' })])[0]?.rows[0]?.hue;
    expect(days([item({ name: 'Tomas Reyes' })])[0]?.rows[0]?.hue).toBe(a);
  });
});

describe('the week’s head and who switched it off', () => {
  const week = { sorted: 18, drafts: 12, sent: 4, costMicros: 51_600, drawnCents: 5 };

  it('counts what it did, to four decimals, and says what left the balance', () => {
    expect(weekOf(t, 'en', week)).toEqual({
      cost: '$0.0516',
      line: '18 sorted · 12 drafts · 4 sent by your team',
      drawn:
        'Our cost plus 20%, already in these figures. $0.05 has left your balance this week; the rest goes toward the next cent.',
    });
    expect(weekOf(t, 'en', { ...week, drawnCents: 0 })?.drawn).toMatch(
      /Nothing has left your balance yet/,
    );
  });

  it('has no head before it has done anything', () => {
    expect(weekOf(t, 'en', { sorted: 0, drafts: 0, sent: 0, costMicros: 0, drawnCents: 0 })).toBe(
      undefined,
    );
  });

  it('names who switched it off by first name, and when', () => {
    const at = local(10, 26, 8, 20);
    expect(offOf(t, 'en', { by: 'u1', at }, [maya, sam])).toEqual({
      name: 'Maya',
      time: timeOf('en', at),
    });
    expect(offOf(t, 'en', { by: null, at }, [maya])?.name).toBe('Someone');
    expect(offOf(t, 'en', undefined, [maya])).toBeUndefined();
  });
});

describe('the thread says the switch too', () => {
  const facts = (off?: { by: string | null; at: string }) => ({
    ai: {
      status: 'on' as const,
      sort: null,
      forMate: null,
      draft: null,
      remember: true,
      ...(off ? { off } : {}),
    },
    locale: 'en',
    now: NOW,
    members: [maya, sam],
    me: maya,
    first: 'Tomas',
    replied: undefined,
    open: false,
    asked: null,
    someone: 'Someone',
    dialWords: (kind: string, setting: string) => ({ label: kind, setting }),
  });

  it('names who switched the AI off and when, and says nothing while it is on', () => {
    const at = local(10, 26, 8, 20);
    expect(aiShownOf(facts({ by: 'u1', at })).switchedOff).toEqual({
      name: 'Maya',
      time: timeOf('en', at),
    });
    expect(aiShownOf(facts({ by: null, at })).switchedOff?.name).toBe('Someone');
    expect(aiShownOf(facts()).switchedOff).toBeUndefined();
  });
});
