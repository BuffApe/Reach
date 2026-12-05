// A person's newest conversations (PEOPLE-06), as the build reads them from the inbox: the newest
// three, each its newest words, when, and who on the team holds it, with how many in all; and how
// long they have been talking, from the first. From the inbox's sample threads; in English unless a
// `t()` is given (the prototype's app).
import type { RecentRow } from '../apps/app/src/screens/PersonRecent.tsx';
import type { PersonViewProps } from '../apps/app/src/screens/PersonView.tsx';
import { INBOX_NOW, mates } from './data/inbox.ts';
import { conversations } from './data/inbox-threads.ts';
import { NOW } from './data/ledger.ts';
import { workspace } from './data/maya.ts';
import { rowTime } from './inbox-format.ts';

const last = <T>(xs: readonly T[]) => xs[xs.length - 1];

type Words = (key: string, values: Record<string, unknown>) => string;
const english: Words = (key, v) =>
  key === 'app.person.talkingSince'
    ? `Talking since ${v.month}`
    : key === 'app.inbox.yesterday'
      ? 'Yesterday'
      : `${v.n} ${v.n === 1 ? 'conversation' : 'conversations'}`;

/**
 * Priya's, or anyone's by name: none before they have written. `extra` are the emails her product
 * sent them (C-137), placed among the rows by when they went, but neither counted as conversations
 * nor a time they talked.
 */
export function recentFor(
  name: string,
  t: Words = english,
  locale = 'en-US',
  extra: readonly { at: string; row: RecentRow }[] = [],
  now: string = INBOX_NOW,
): Pick<PersonViewProps, 'recent' | 'since'> {
  const threads = conversations
    .filter((x) => x.with === name && x.state !== 'spam' && x.messages.length > 0)
    .map((x) => ({ x, at: last(x.messages)?.at ?? '' }));
  const rows = [
    ...threads.map(({ x, at }) => ({
      at,
      row: {
        id: x.id,
        words: (last(x.messages)?.body ?? '').split('\n')[0] ?? '',
        // By the inbox's rule and clock, as Sent and the thread say it: one email, one time (C-145).
        when: rowTime({ t, locale } as Parameters<typeof rowTime>[0], at, now),
        holder: x.holder ? mates[x.holder] : undefined,
      },
    })),
    ...extra,
  ].sort((a, b) => b.at.localeCompare(a.at));
  if (rows.length === 0) return {};
  const first = threads.flatMap(({ x }) => x.messages.map((m) => m.at)).sort()[0];
  const recent = { rows: rows.slice(0, 3).map((r) => r.row) };
  if (!first) return { recent };
  const year = first.slice(0, 4) !== NOW.slice(0, 4);
  const month = new Intl.DateTimeFormat(locale, {
    month: 'long',
    ...(year ? { year: 'numeric' } : {}),
    timeZone: workspace.timeZone,
  }).format(Date.parse(first));
  return {
    since: t('app.person.talkingSince', { month }),
    recent: { ...recent, count: t('app.person.recentCount', { n: threads.length }) },
  };
}
