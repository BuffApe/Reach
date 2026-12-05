/**
 * A place's conversations as rows, what is done to several at once (done, handed over, snoozed),
 * and plain-word search (C-020). The rows say who it is with, where it came and its newest words;
 * a conversation that is held wears its holder's face.
 */
import { useShell } from '@buffcore/app-shell';
import type { T } from '@buffcore/i18n';
import { useLocale, useT } from '@buffcore/i18n/react';
import { useAction, useRoute } from '@buffcore/sdk/react';
import { useRef, useState } from 'react';
import {
  assign,
  getThread,
  list,
  search,
  updateThread,
} from '../../../../packages/conversations/src/contract.ts';
import type { InboxBulk } from './InboxRows.tsx';
import { type Listed, type Member, PAGE, queryOf, useMembers } from './inbox-data.ts';
import { type KindId, useKindFilter, useSenderKinds } from './inbox-kinds.ts';
import { sinceDay } from './inbox-remind.ts';
import { useSentBy } from './inbox-sent-by.ts';
import { useRowSorts } from './inbox-sorts.ts';
import type { InboxRow, InboxToastProps } from './inbox-types.ts';
import { backAt, firstLine, rowTime, snoozeTimes } from './inbox-words.ts';
import { useWritten } from './inbox-written.ts';
import type { Load } from './PageFrame.tsx';

/** One conversation as a row: who and what, the last line, when, and who holds it. */
export function rowOf(
  x: Listed,
  words: { t: T; locale: string; now: number; members: readonly Member[] },
): InboxRow {
  const holder = words.members.find((m) => m.id === x.holder?.memberId);
  const replier = words.members.find((m) => m.id === x.replying[0]);
  const noted = x.mention
    ? {
        by: words.members.find((m) => m.id === x.mention?.by)?.first ?? words.t('app.team.someone'),
        words: firstLine(x.mention.words),
      }
    : undefined;
  // A row says when its line happened: the note that names her, else the last email.
  const at = x.mention?.at ?? x.last?.at ?? x.createdAt;
  return {
    id: x.id,
    name: x.name ?? x.peer,
    // Email subjects arrive with the mail itself (C-074): until then a row says which address it came to.
    subject: x.lineAddress ?? words.t('app.inbox.noSubject'),
    // A phone's line two shows the first words in its place, not the address (INBOX-04).
    standIn: true,
    snippet: firstLine(x.last?.body ?? ''),
    time: rowTime(words.locale, at, words.now),
    holder: holder ? { name: holder.name, team: true } : undefined,
    // "Sam is replying" (C-114) and the note that mentioned her, which is why it is hers to see.
    replying: replier?.first,
    mention: noted,
    // Her reminder came back: no one answered the email she sent that day (C-116).
    noReplySince: x.noReplySince ? sinceDay(words.locale, x.noReplySince, words.now) : undefined,
    backAt: x.snoozedUntil ? backAt(words.t, words.locale, x.snoozedUntil, words.now) : undefined,
  };
}

/** A row with what its sender is (C-115) in its words; a sender who is not one of her people has none. */
export const kindedRow = (row: InboxRow, kind: KindId | undefined, t: T): InboxRow =>
  kind ? { ...row, kind: t(`app.kind.${kind}`) } : row;

/** What a bulk act did, so Undo can take it back. */
interface Done {
  ids: string[];
  act: 'done' | 'snoozed';
}

/**
 * A place's rows (a hundred at most), the ones chosen, and what happens to them. "Hand to" hands
 * to the other teammate; a watcher acts on nothing, so is offered nothing. Done and Snooze can be
 * taken back while the toast is up.
 */
export function useInboxList(key: string) {
  const { api } = useShell();
  const t = useT();
  const { locale } = useLocale();
  const { members, me } = useMembers();
  // Drafts and Sent are what she and the team wrote: their own routes, not views of conversations.
  const written = key === 'drafts' || key === 'sent';
  const mine = useWritten(key, members, me);
  const read = useRoute(
    api,
    list,
    { query: { ...queryOf(key), limit: PAGE } },
    { enabled: !written },
  );
  const change = useAction(api, updateThread, [list.path, getThread.path]);
  const hand = useAction(api, assign, [list.path, getThread.path]);
  const [selected, onSelect] = useState<string[]>([]);
  const [toast, setToast] = useState<InboxToastProps | undefined>();
  const last = useRef<Done | null>(null);
  const handTo =
    me.role === 'watcher' ? undefined : members.find((m) => m.id !== me.id && m.role !== 'watcher');
  const now = Date.now();

  const finish = (ids: string[], act: Done['act'], when?: string) => {
    last.current = { ids, act };
    onSelect([]);
    setToast({ kind: act, count: ids.length, when, undo: true });
  };
  const everyone = (ids: string[], body: object) =>
    Promise.allSettled(ids.map((id) => change.mutateAsync({ params: { id }, body })));

  const onBulk = async (action: InboxBulk, ids: string[]) => {
    if (action === 'done') {
      await everyone(ids, { status: 'done' });
      finish(ids, 'done');
    } else if (action === 'snooze') {
      const until = snoozeTimes(Date.now())[1] as string;
      await everyone(ids, { snoozedUntil: until });
      finish(ids, 'snoozed', backAt(t, locale, until, Date.now()));
    } else if (action === 'hand' && handTo) {
      const sent = await Promise.allSettled(
        ids.map((id) => hand.mutateAsync({ params: { id }, body: { memberId: handTo.id } })),
      );
      const refused = sent.some((one) => one.status === 'rejected');
      onSelect([]);
      setToast(
        refused
          ? { kind: 'denied', name: handTo.first }
          : { kind: 'handed', count: ids.length, name: handTo.first },
      );
    }
    void read.refetch();
  };
  const onUndo = async () => {
    const back = last.current;
    last.current = null;
    setToast(undefined);
    if (!back) return;
    await everyone(back.ids, back.act === 'done' ? { status: 'open' } : { snoozedUntil: null });
    void read.refetch();
  };

  // What each sender is (C-115): the word beside their row, and the Kind chip's choice of one.
  const items = read.data?.items ?? [];
  const kindOf = useSenderKinds(written ? [] : items);
  const sortOf = useRowSorts(
    items.map((x) => x.id),
    written,
  );
  const kinds = useKindFilter(key, items.map(kindOf), written);
  // Sent's own filter (C-144): by who sent it, her team or her product, opening on her default.
  const sentBy = useSentBy(key === 'sent', mine.rows);
  const filter = key === 'sent' ? sentBy : kinds;
  const rows = written
    ? sentBy.rows
    : items
        .filter((x) => !kinds.chosen || kindOf(x) === kinds.chosen)
        .map((x) => ({
          ...kindedRow(rowOf(x, { t, locale, now, members }), kindOf(x), t),
          sort: sortOf(x.id),
        }));
  return {
    rows,
    kinds: filter.filter,
    onKind: filter.onKind,
    onKindMenu: filter.onKindMenu,
    selected,
    handTo: handTo?.first,
    toast,
    load: written
      ? mine.load
      : ((read.isError ? 'error' : read.isPending ? 'loading' : 'ready') as Load),
    onRetry: written ? mine.onRetry : () => void read.refetch(),
    /** What a tapped row opens: a draft in the composer, or the conversation a sent email is on. */
    drafts: mine.drafts,
    threadOf: mine.threadOf,
    onSelect,
    onBulk: (action: InboxBulk, ids: string[]) => void onBulk(action, ids),
    onUndo: () => void onUndo(),
    onToastGone: () => setToast(undefined),
  };
}

/**
 * Plain-word search over what was said: the conversations whose words contain what she typed, the
 * newest first, each with the words that matched. It reads the text, not the meaning (the AI's
 * search comes later).
 */
export function useInboxSearch(searched: string) {
  const { api } = useShell();
  const t = useT();
  const { locale } = useLocale();
  const { members } = useMembers();
  const asked = searched.trim() !== '';
  const found = useRoute(
    api,
    search,
    { query: { q: searched.trim(), limit: PAGE } },
    { enabled: asked },
  );
  const threads = useRoute(api, list, { query: { view: 'all', limit: PAGE } }, { enabled: asked });
  const byId = new Map((threads.data?.items ?? []).map((x) => [x.id, x]));
  const kindOf = useSenderKinds(threads.data?.items ?? []);
  const seen = new Set<string>();
  const now = Date.now();
  const results = (found.data?.items ?? []).flatMap((hit) => {
    const x = byId.get(hit.threadId);
    if (!x || seen.has(x.id)) return [];
    seen.add(x.id);
    const row = kindedRow(rowOf(x, { t, locale, now, members }), kindOf(x), t);
    return [{ ...row, snippet: firstLine(hit.body), time: rowTime(locale, hit.at, now) }];
  });
  return {
    results: asked ? results : [],
    load: (found.isError || threads.isError
      ? 'error'
      : asked && (found.isPending || threads.isPending)
        ? 'loading'
        : 'ready') as Load,
    onRetry: () => {
      void found.refetch();
      void threads.refetch();
    },
  };
}
