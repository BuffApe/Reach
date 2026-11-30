import { useShell } from '@buffcore/app-shell';
import type { T } from '@buffcore/i18n';
import { useLocale, useT } from '@buffcore/i18n/react';
import { useRoute } from '@buffcore/sdk/react';
import { list } from '../../../../packages/conversations/src/contract.ts';
import { dayTime, sameYear } from './formats.ts';
import { type Listed, type Member, PAGE, useMembers } from './inbox-data.ts';
import type { PersonViewProps } from './PersonView.tsx';

/** The newest conversations a person's page lists. */
const SHOWN = 3;

/**
 * What happened with one person lately (PEOPLE-06, J10), from their conversations: the newest three,
 * each its newest words, when, and who on the team holds it, with how many in all; and how long they
 * have been talking ("Talking since October"), from the first one. Pure, so it is tested without a
 * screen. None before they have written.
 */
export function recentOf(
  t: T,
  locale: string,
  theirs: readonly Listed[],
  members: readonly Member[],
  now: number,
): Pick<PersonViewProps, 'recent' | 'since'> {
  if (theirs.length === 0) return {};
  const first = theirs.reduce((a, b) => (a.createdAt < b.createdAt ? a : b));
  const month = new Intl.DateTimeFormat(locale, {
    month: 'long',
    ...(sameYear(first.createdAt, now) ? {} : { year: 'numeric' }),
  }).format(Date.parse(first.createdAt));
  return {
    since: t('app.person.talkingSince', { month }),
    recent: {
      count: t('app.person.recentCount', { n: theirs.length }),
      rows: theirs.slice(0, SHOWN).map((x) => {
        const holder = members.find((m) => m.id === x.holder?.memberId);
        return {
          id: x.id,
          words: x.last?.body.split('\n')[0] ?? '',
          when: dayTime(locale, x.last?.at ?? x.createdAt, now),
          holder: holder ? { name: holder.name, team: true } : undefined,
        };
      }),
    },
  };
}

/**
 * One person's recent conversations, read as the inbox's person panel reads them: the inbox's
 * newest hundred, theirs among them. Nothing is asked until the person is known.
 */
export function usePersonRecent(
  personId: string | null,
): Pick<PersonViewProps, 'recent' | 'since'> {
  const t = useT();
  const { locale } = useLocale();
  const { api } = useShell();
  const { members } = useMembers();
  const all = useRoute(
    api,
    list,
    { query: { view: 'all', limit: PAGE } },
    { enabled: Boolean(personId) },
  );
  const theirs = (all.data?.items ?? []).filter(
    (x) => personId !== null && x.personId === personId,
  );
  return recentOf(t, locale, theirs, members, Date.now());
}
