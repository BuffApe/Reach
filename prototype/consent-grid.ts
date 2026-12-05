// A person's answers by topic and channel, as their page's "Agreed to" grid draws them (C-059), and
// the same answers the person panel beside a thread lists (C-145). Sample words, in English.
import { oneLine } from '../apps/app/src/screens/consent-words.ts';
import type { PanelAgreed } from '../apps/app/src/screens/inbox-types.ts';
import { shortFrom } from './consent-short.ts';
import type { ConsentEntry, Person } from './data/people.ts';
import { dayAt } from './day-words.ts';

/** A grid cell's short word, so it keeps to one line, as in the comp. */
const SHORT = {
  agreed: 'Agreed',
  unknown: 'No answer',
  'not-agreed': 'Said no',
  stopped: 'Stopped',
};
/** Where, then when, in the few words a cell's two lines hold ("Your import · Nov 15", PEOPLE-22). */
const sinceOf = (e: ConsentEntry) =>
  e.from && e.at ? `${shortFrom(e.from)} · ${oneLine(dayAt('en-US', e.at))}` : undefined;
const cell = (channel: string, e: ConsentEntry) => ({
  channel,
  state: e.state === 'not-agreed' ? 'notAgreed' : e.state,
  label: SHORT[e.state],
  source: sinceOf(e),
});
/**
 * Her answers by topic: the import's yes counts for the newsletter and product updates (what it
 * asked); offers and her own topics haven't been asked. Nothing brought texts in. No cell offers
 * Ask: an ask can't send yet, so the build leaves it out (PEOPLE-02).
 */
export const gridOf = (p: Person, topics: readonly [string, string][]) => ({
  channels: [
    { id: 'email', label: 'Email' },
    { id: 'text', label: 'Texts' },
  ],
  rows: topics.map(([topic, label]) => {
    // A stop from everything answers every topic; otherwise only the two the import asked about.
    const asked =
      topic === 'newsletter' || topic === 'updates' || p.consent.email.state === 'stopped';
    const unknown: ConsentEntry = { state: 'unknown' };
    return {
      topic,
      label,
      cells: [
        cell('Email', asked ? p.consent.email : unknown),
        cell('Texts', asked ? p.consent.text : unknown),
      ],
    };
  }),
  askLabel: 'Ask',
});
export const STARTERS: [string, string][] = [
  ['newsletter', 'Newsletter'],
  ['updates', 'Product updates'],
  ['offers', 'Offers'],
];

/** A grid row as both grids give it: the topic, its words, and each channel's answer, email first. */
interface GridRow {
  topic: string;
  label: string;
  cells: readonly { state: string; source?: string }[];
}

/**
 * What the person beside a thread lists under Agreed to (C-145), read from the grid their page draws:
 * each topic they said yes to by email, with where and when; or, once they asked us to stop (on the
 * record, or on every topic), the stop alone. Nothing asked, nothing said.
 */
export function agreedFrom(
  rows: readonly GridRow[],
  stoppedAll: boolean,
  stopLabel: string,
): PanelAgreed[] {
  const email = (r: GridRow) => r.cells[0];
  const stopped =
    stoppedAll || (rows.length > 0 && rows.every((r) => email(r)?.state === 'stopped'));
  if (stopped) {
    const first = rows[0] ? email(rows[0]) : undefined;
    return [{ key: 'stop', state: 'stopped', label: stopLabel, source: first?.source }];
  }
  return rows
    .filter((r) => email(r)?.state === 'agreed')
    .map((r) => ({ key: r.topic, state: 'agreed', label: r.label, source: email(r)?.source }));
}
