// A person's newest conversations (PEOPLE-06), as the build reads them from the inbox: the newest
// three, each its newest words, when, and who on the team holds it, with how many in all; and how
// long they have been talking, from the first. From the inbox's sample threads; in English unless a
// `t()` is given (the prototype's app).
import type { PersonViewProps } from '../apps/app/src/screens/PersonView.tsx';
import { mates } from './data/inbox.ts';
import { conversations } from './data/inbox-threads.ts';
import { NOW } from './data/ledger.ts';
import { workspace } from './data/maya.ts';
import { dayAt } from './day-words.ts';

const last = <T>(xs: readonly T[]) => xs[xs.length - 1];

type Words = (key: string, values: Record<string, unknown>) => string;
const english: Words = (key, v) =>
  key === 'app.person.talkingSince'
    ? `Talking since ${v.month}`
    : `${v.n} ${v.n === 1 ? 'conversation' : 'conversations'}`;

/** Priya's, or anyone's by name: none before they have written. */
export function recentFor(
  name: string,
  t: Words = english,
  locale = 'en-US',
): Pick<PersonViewProps, 'recent' | 'since'> {
  const theirs = conversations
    .filter((x) => x.with === name && x.state !== 'spam' && x.messages.length > 0)
    .map((x) => ({ x, at: last(x.messages)?.at ?? '' }))
    .sort((a, b) => b.at.localeCompare(a.at));
  if (theirs.length === 0) return {};
  const first = theirs
    .flatMap(({ x }) => x.messages.map((m) => m.at))
    .reduce((a, b) => (a < b ? a : b));
  const year = first.slice(0, 4) !== NOW.slice(0, 4);
  const month = new Intl.DateTimeFormat(locale, {
    month: 'long',
    ...(year ? { year: 'numeric' } : {}),
    timeZone: workspace.timeZone,
  }).format(Date.parse(first));
  return {
    since: t('app.person.talkingSince', { month }),
    recent: {
      count: t('app.person.recentCount', { n: theirs.length }),
      rows: theirs.slice(0, 3).map(({ x, at }) => ({
        id: x.id,
        words: (last(x.messages)?.body ?? '').split('\n')[0] ?? '',
        when: dayAt(locale, at),
        holder: x.holder ? mates[x.holder] : undefined,
      })),
    },
  };
}
