/**
 * What the team does around a reply (C-114), on `/inbox/[id]`: "@" naming a teammate in a note, the
 * ask before a second reply ("Sam replied 1 minute ago. Send yours too?"), and the draft kept on the
 * server while she writes, so a teammate's thread says "Maya is replying". None of it waits on
 * anything: the ask is a question she answers, and a draft that cannot be kept is let go.
 */
import { useShell } from '@buffcore/app-shell';
import type { RouteOutput } from '@buffcore/contracts';
import { useAction } from '@buffcore/sdk/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { FacePerson } from '../../../../design/components/Face.tsx';
import {
  deleteDraft,
  type getThread,
  listDrafts,
  saveDraft,
} from '../../../../packages/conversations/src/contract.ts';
import type { Member } from './inbox-data.ts';
import { faceOfMember } from './inbox-entries.ts';
import { agoOf } from './inbox-words.ts';
import { useSize } from './size.tsx';
import { SAVE_MS } from './write-delays.ts';
import { newId } from './write-work.ts';

/** How often a conversation that stays open reads who is replying again. */
const REFRESH_MS = 15_000;

/** What a conversation is read with while it is open: who is replying is asked again as it stays. */
export const whileOpen = (enabled: boolean) => ({ enabled, refetchInterval: REFRESH_MS });

/** A teammate a note can name: an owner or a teammate, never her and never a watcher. */
export type Mentionable = FacePerson & { key: string; first: string };

export const mentionableOf = (members: readonly Member[], me: Member): Mentionable[] =>
  members
    .filter((m) => m.id !== me.id && m.role !== 'watcher')
    .map((m) => ({ ...faceOfMember(m), key: m.id, first: m.first }));

const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');

/**
 * Who a note's words name: each "@First" that is a teammate, once. An address ("lee@sam.com") names
 * nobody: the "@" must not follow a letter, a digit or an address's own marks.
 */
export const mentionsIn = (body: string, team: readonly Mentionable[]): string[] =>
  team
    .filter((m) =>
      new RegExp(`(?<![\\p{L}\\p{N}._%+-])@${escaped(m.first)}(?![\\p{L}\\p{N}])`, 'iu').test(body),
    )
    .map((m) => m.key);

/** "@" picked a teammate: the half-typed name becomes "@Sam ". */
export const mentioned = (body: string, first: string): string =>
  body.replace(/@\p{L}*$/u, `@${first} `);

/**
 * A teammate replied a moment ago, with nothing since: sending asks first. `ask` says whether it did
 * (so she did not send yet); `close` is "Keep mine as a draft", which only closes the question.
 */
export function useSecondReply(
  replied: RouteOutput<typeof getThread>['replied'] | undefined,
  members: readonly Member[],
  locale: string,
) {
  const [asked, setAsked] = useState(false);
  const who = replied ? members.find((m) => m.id === replied.memberId) : undefined;
  return {
    asking:
      asked && replied && who
        ? { who: faceOfMember(who), first: who.first, ago: agoOf(locale, replied.at, Date.now()) }
        : undefined,
    ask: () => {
      if (who) setAsked(true);
      return Boolean(who);
    },
    close: () => setAsked(false),
  };
}

export type SecondReply = ReturnType<typeof useSecondReply>;

/**
 * Her reply, kept as a draft on the conversation while she writes it, a moment after she stops, so a
 * teammate sees "Maya is replying"; let go when she empties it or sends it. `id` is the draft's, which
 * a send through `write` takes with it; a plain reply is followed by `drop`.
 */
export function useReplyDraft(threadId: string, body: string, on: boolean) {
  const { api } = useShell();
  const size = useSize();
  const doSave = useAction(api, saveDraft, [listDrafts.path]);
  const doDelete = useAction(api, deleteDraft, [listDrafts.path]);
  const id = useMemo(() => (threadId ? newId() : ''), [threadId]);
  const kept = useRef(false);

  // biome-ignore lint/correctness/useExhaustiveDependencies: the words and where she is writing them are what matter
  useEffect(() => {
    if (!id) return;
    const words = on ? body.trim() : '';
    if (words === '' && !kept.current) return;
    const timer = setTimeout(() => {
      const run =
        words === ''
          ? doDelete.mutateAsync({ params: { id } })
          : doSave.mutateAsync({
              params: { id },
              body: { threadId, body, startedOn: size === 'desktop' ? 'computer' : size },
            });
      kept.current = words !== '';
      run.catch(() => undefined);
    }, SAVE_MS);
    return () => clearTimeout(timer);
  }, [id, body, on]);

  return {
    id,
    /** It went: the draft goes too, now and not after the next pause in typing. */
    drop: () => {
      if (!kept.current) return;
      kept.current = false;
      void doDelete.mutateAsync({ params: { id } }).catch(() => undefined);
    },
  };
}
