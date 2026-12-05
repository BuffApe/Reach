/**
 * What she and the team wrote (C-111): Drafts, the emails she started and has not sent, and Sent,
 * what the team sent one-to-one with who sent it. Each is a list of rows like a place's
 * conversations; a draft opens in the composer, a sent email on its conversation.
 */
import { useShell } from '@buffcore/app-shell';
import type { RouteOutput } from '@buffcore/contracts';
import type { T } from '@buffcore/i18n';
import { useLocale, useT } from '@buffcore/i18n/react';
import { useRoute } from '@buffcore/sdk/react';
import { listLines } from 'channels-extension/contract';
import { listDrafts, listSent } from '../../../../packages/conversations/src/contract.ts';
import { type Member, PAGE } from './inbox-data.ts';
import { productRow, useProductSends } from './inbox-product.ts';
import type { InboxRow } from './inbox-types.ts';
import { backAt, firstLine, rowTime } from './inbox-words.ts';
import type { Load } from './PageFrame.tsx';

type Draft = RouteOutput<typeof listDrafts>['items'][number];
type Mailed = RouteOutput<typeof listSent>['items'][number];

interface Words {
  t: T;
  locale: string;
  now: number;
}

/** A draft as a row: who it is to, its subject and first words, when it was changed, and where it was started. */
export function draftRow(d: Draft, w: Words): InboxRow {
  const first = d.to[0];
  return {
    id: d.id,
    name: first ? (first.name ?? first.address) : w.t('app.inbox.draft.nobody'),
    subject: d.subject || w.t('app.inbox.noSubject'),
    snippet: firstLine(d.body),
    time: rowTime(w.locale, d.updatedAt, w.now),
    draft: {
      started: d.startedOn,
      ...(d.sendAt ? { sendAt: backAt(w.t, w.locale, d.sendAt, w.now) } : {}),
    },
  };
}

/** An email the team sent as a row: who it went to, its subject and first words, and who sent it, as whom. */
export function sentRow(
  m: Mailed,
  w: Words,
  who: { members: readonly Member[]; me: Member; ownerOf: (lineId: string) => string | null },
): InboxRow {
  const author = who.members.find((x) => x.id === m.authorId);
  const owner = who.members.find((x) => x.id === who.ownerOf(m.lineId));
  return {
    id: m.id,
    name: m.name ?? m.peer,
    subject: m.subject || m.lineAddress || w.t('app.inbox.noSubject'),
    snippet: firstLine(m.body),
    time: rowTime(w.locale, m.at, w.now),
    sentBy: {
      name: author?.first ?? w.t('app.team.someone'),
      ...(owner && owner.id !== m.authorId ? { as: owner.first } : {}),
      ...(m.authorId === who.me.id ? { you: true } : {}),
    },
  };
}

/** Rows by when each went, the newest first. */
export const newestFirst = <R>(timed: readonly { at: string; row: R }[]): R[] =>
  [...timed].sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).map((x) => x.row);

/**
 * The rows of Drafts or Sent, whichever `key` names; nothing is asked for any other place. `target`
 * says where a tapped row goes: a draft's ID opens the composer, a sent email's conversation opens.
 */
export function useWritten(key: string, members: readonly Member[], me: Member) {
  const { api } = useShell();
  const t = useT();
  const { locale } = useLocale();
  const drafts = useRoute(
    api,
    listDrafts,
    { query: { limit: PAGE } },
    { enabled: key === 'drafts' },
  );
  const sent = useRoute(api, listSent, { query: { limit: PAGE } }, { enabled: key === 'sent' });
  const lines = useRoute(api, listLines, { query: { limit: PAGE } }, { enabled: key === 'sent' });
  const now = Date.now();
  const words = { t, locale, now };
  const ownerOf = (id: string) => lines.data?.items.find((x) => x.id === id)?.ownerId ?? null;
  // Her product's emails (C-137) are Sent's too, among the team's by when they went.
  const product = useProductSends(key === 'sent');
  const read = key === 'drafts' ? drafts : sent;
  const rows =
    key === 'drafts'
      ? (drafts.data?.items ?? []).map((d) => draftRow(d, words))
      : newestFirst([
          ...(sent.data?.items ?? []).map((m) => ({
            at: m.at,
            row: sentRow(m, words, { members, me, ownerOf }),
          })),
          ...(product.data?.items ?? []).map((s) => ({ at: s.at, row: productRow(s, words) })),
        ]);
  return {
    rows,
    drafts: drafts.data?.items ?? [],
    threadOf: (rowId: string) => sent.data?.items.find((m) => m.id === rowId)?.threadId,
    load: (read.isError ? 'error' : read.isPending ? 'loading' : 'ready') as Load,
    onRetry: () => void read.refetch(),
  };
}
