import { useShell } from '@buffcore/app-shell';
import type { T } from '@buffcore/i18n';
import { useLocale, useT } from '@buffcore/i18n/react';
import { useRoute } from '@buffcore/sdk/react';
import { list } from '../../../../packages/conversations/src/contract.ts';
import { sameYear } from './formats.ts';
import { type Listed, type Member, PAGE, useMembers } from './inbox-data.ts';
import { type ProductSend, productRecent, useProductSends } from './inbox-product.ts';
import { rowTime } from './inbox-words.ts';
import { newestFirst } from './inbox-written.ts';
import type { RecentRow } from './PersonRecent.tsx';
import type { PersonViewProps } from './PersonView.tsx';

/** The newest conversations a person's page lists. */
const SHOWN = 3;

/**
 * What happened with one person lately (PEOPLE-06, J10), from their conversations and the emails her
 * product sent them (C-137): the newest three, each its newest words, when, and who on the team holds
 * it, with how many conversations in all; and how long they have been talking ("Talking since
 * October"), from the first one. Pure, so it is tested without a screen. None before they have
 * written or been sent one.
 */
export function recentOf(
  t: T,
  locale: string,
  theirs: readonly Listed[],
  members: readonly Member[],
  now: number,
  sends: readonly ProductSend[] = [],
): Pick<PersonViewProps, 'recent' | 'since'> {
  if (theirs.length === 0 && sends.length === 0) return {};
  const rows = newestFirst<RecentRow>([
    ...theirs.map((x) => {
      const holder = members.find((m) => m.id === x.holder?.memberId);
      const at = x.last?.at ?? x.createdAt;
      return {
        at,
        row: {
          id: x.id,
          words: x.last?.body.split('\n')[0] ?? '',
          // As the Inbox's row says it, so one email has one time (C-144).
          when: rowTime(locale, at, now),
          holder: holder ? { name: holder.name, team: true } : undefined,
        },
      };
    }),
    ...sends.map((s) => ({ at: s.at, row: productRecent(s, { t, locale, now }) })),
  ]).slice(0, SHOWN);
  if (theirs.length === 0) return { recent: { rows } };
  const first = theirs.reduce((a, b) => (a.createdAt < b.createdAt ? a : b));
  const month = new Intl.DateTimeFormat(locale, {
    month: 'long',
    ...(sameYear(first.createdAt, now) ? {} : { year: 'numeric' }),
  }).format(Date.parse(first.createdAt));
  return {
    since: t('app.person.talkingSince', { month }),
    recent: { count: t('app.person.recentCount', { n: theirs.length }), rows },
  };
}

/**
 * One person's recent conversations, read as the inbox's person panel reads them: the inbox's
 * newest hundred, theirs among them; and what her product sent them. Nothing is asked until the
 * person is known.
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
  const sends = useProductSends(Boolean(personId), personId);
  const theirs = (all.data?.items ?? []).filter(
    (x) => personId !== null && x.personId === personId,
  );
  return recentOf(t, locale, theirs, members, Date.now(), sends.data?.items ?? []);
}
