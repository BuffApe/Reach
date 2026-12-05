/**
 * The person beside a thread (C-020, C-145): who they are and what we know, then, under About on a
 * computer, their page's Recent and Agreed to, from the same reads their page makes: their
 * conversations in the inbox's newest hundred with her product's sends to them (`recentOf`), and
 * their consent by topic (`personGrid`). One email has one time, by the inbox's rule and clock.
 */
import type { RouteOutput } from '@buffcore/contracts';
import type { T } from '@buffcore/i18n';
import type { getPerson } from 'contacts-extension/contract';
import type { getThread } from '../../../../packages/conversations/src/contract.ts';
import { shortHeard } from './consent-words.ts';
import type { Listed } from './inbox-data.ts';
import { personOf } from './inbox-entries.ts';
import { useProductSends } from './inbox-product.ts';
import type { ThreadGoes } from './inbox-thread-parts.ts';
import type { PanelAgreed, PanelRecent, ThreadPerson } from './inbox-types.ts';
import { countOf } from './inbox-words.ts';
import type { PersonViewProps } from './PersonView.tsx';
import { recentOf } from './person-recent.ts';
import { personGrid } from './person-topics.ts';

type Said = RouteOutput<typeof getPerson>;
type Words = Parameters<typeof personOf>[2];

/**
 * Their page's Recent beside the thread: the same rows, the open conversation marked open (not a
 * button), and "See all 6" when they have more conversations than the rows show.
 */
export function recentPanel(
  t: T,
  locale: string,
  recent: PersonViewProps['recent'],
  talks: number,
  open: string,
  go: Pick<PanelRecent, 'onOpen' | 'onMore'>,
): PanelRecent | undefined {
  if (!recent) return undefined;
  return {
    rows: recent.rows.map((r) => (r.id === open ? { ...r, open: true } : r)),
    more:
      talks > recent.rows.length
        ? t('app.thread.person.seeAll', { n: new Intl.NumberFormat(locale).format(talks) })
        : undefined,
    ...go,
  };
}

/**
 * Their page's Agreed to, read from the grid it draws: each topic they said yes to by email, with
 * where and when; or, once they asked us to stop (on their record, or on every topic), the stop
 * alone. Nothing asked, nothing said; none before their record is read.
 */
export function agreedPanel(
  t: T,
  locale: string,
  said: Said | undefined,
): PanelAgreed[] | undefined {
  if (!said) return undefined;
  const channel = t('app.channel.email');
  const rows = (personGrid(t, locale, said.topics)?.rows ?? []).map((r) => ({
    ...r,
    email: r.cells.find((c) => c.channel === channel),
  }));
  const record = said.person.consent.find((c) => c.channel === 'email');
  const stopped =
    record?.state === 'stopped' ||
    (rows.length > 0 && rows.every((r) => r.email?.state === 'stopped'));
  if (stopped) {
    const source =
      record?.state === 'stopped' ? shortHeard(t, locale, record) : rows[0]?.email?.source;
    return [{ key: 'stop', state: 'stopped', label: t('app.consent.stopped'), source }];
  }
  return rows
    .filter((r) => r.email?.state === 'agreed')
    .map((r) => ({ key: r.topic, state: 'agreed', label: r.label, source: r.email?.source }));
}

/**
 * The person the open thread is with, as the panel beside it says them: About from the thread and
 * their record, then Recent (a row opens that conversation, her product's send in Sent; See all
 * opens their page) and Agreed to.
 */
export function useThreadPerson(p: {
  id: string;
  read: RouteOutput<typeof getThread> | undefined;
  said: Said | undefined;
  listed: readonly Listed[];
  words: Words;
  goes: Pick<ThreadGoes, 'onOpen' | 'onPerson'>;
}): ThreadPerson {
  const { t, locale, now, members } = p.words;
  const personId = p.read?.thread.personId ?? null;
  const sends = useProductSends(Boolean(personId), personId);
  const talks = personId ? p.listed.filter((x) => x.personId === personId) : [];
  const email = p.said?.person.consent.find((c) => c.channel === 'email');
  const person = personOf(
    p.read,
    {
      conversations: countOf(locale, talks.length),
      // Talking since their first conversation, whichever it is (C-144).
      firstAt: talks.map((x) => x.createdAt).sort()[0],
      consent: email ? t(`app.thread.person.consent.${email.state}`) : undefined,
      // What they are to the business (C-115): New until a member sorts them.
      kind: p.said ? t(`app.kind.${p.said.person.kind ?? 'new'}`) : undefined,
    },
    p.words,
  );
  const { recent } = recentOf(t, locale, talks, members, now, sends.data?.items ?? []);
  const onPerson = p.goes.onPerson;
  return {
    ...person,
    recent: recentPanel(t, locale, recent, talks.length, p.id, {
      onOpen: p.goes.onOpen,
      onMore: personId && onPerson ? () => onPerson(personId) : undefined,
    }),
    agreed: agreedPanel(t, locale, p.said),
  };
}
