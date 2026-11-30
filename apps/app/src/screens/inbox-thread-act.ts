/**
 * What she does to a conversation besides writing in it (C-021): "I'm on it" and Take it, Hand to,
 * Done, Snooze, and a private note, each asked of `conversations` through `act` (a refusal is said
 * in the toast) with the Undo that puts it back as it was.
 */
import { useShell } from '@buffcore/app-shell';
import { useT } from '@buffcore/i18n/react';
import { useAction } from '@buffcore/sdk/react';
import {
  addNote,
  assign,
  take,
  updateThread,
} from '../../../../packages/conversations/src/contract.ts';
import type { Member } from './inbox-data.ts';
import type { InboxToastProps } from './inbox-types.ts';
import { backAt } from './inbox-words.ts';
import type { ThreadViewProps } from './thread-view-types.ts';

/** Ask `conversations`, tell what came of it. */
export type Act = <T>(
  run: () => Promise<T>,
  then: (answer: T) => void,
  failed?: (error: unknown) => void,
) => Promise<void>;

export interface ThreadActing {
  id: string;
  /** The routes to read again after any of these. */
  paths: string[];
  act: Act;
  tell: (next: InboxToastProps, back?: () => Promise<unknown>) => void;
  holder?: Member;
  mate?: Member;
  me: Member;
  locale: string;
  refetch: () => unknown;
  setLost: (lost: { id: string; kind: 'raced' | 'denied' } | undefined) => void;
  setBody: (text: string) => void;
  setSheet: (sheet: ThreadViewProps['sheet']) => void;
  onGone: () => void;
}

export function useThreadActions(p: ThreadActing) {
  const { api } = useShell();
  const t = useT();
  const { id, act, tell, holder, mate, me } = p;
  const doTake = useAction(api, take, p.paths);
  const doHand = useAction(api, assign, p.paths);
  const doChange = useAction(api, updateThread, p.paths);
  const doNote = useAction(api, addNote, p.paths);

  /** Let go of it, or give it to `to`: what Undo does to a pick-up, a take-back or a handover. */
  const giveTo = (to: string | null) => () =>
    doHand.mutateAsync({ params: { id }, body: { memberId: to } });
  const patch = (body: { status?: 'open' | 'done'; snoozedUntil?: string | null }) =>
    doChange.mutateAsync({ params: { id }, body });

  return {
    /** A private note, naming the teammates "@" picked (C-114): they are buzzed, never the person. */
    note: (text: string, mentions: string[] = []) =>
      act(
        () => doNote.mutateAsync({ params: { id }, body: { text, mentions } }),
        () => {
          p.setBody('');
          tell({ kind: 'noted' });
        },
      ),
    /**
     * "I'm on it" (`held`) or "Take it" (`took`), with Undo that puts it back as it was. When someone
     * has it, a pick-up that lost the race is said in the bar, and a take-back a teammate may not make
     * is said with who has it; either way what holds it now is read again.
     */
    hold: (kind: 'held' | 'took') =>
      act(
        () => doTake.mutateAsync({ params: { id }, body: {} }),
        () => {
          p.setLost(undefined);
          tell({ kind, undo: true }, giveTo(holder?.id ?? null));
        },
        () => {
          p.setLost({ id, kind: kind === 'held' ? 'raced' : 'denied' });
          if (kind === 'took' && holder) tell({ kind: 'denied', name: holder.first });
          void p.refetch();
        },
      ),
    onHand: () =>
      mate &&
      void act(
        () => doHand.mutateAsync({ params: { id }, body: { memberId: mate.id } }),
        // A teammate who handed it over no longer holds it, so only the owner can take it back.
        () =>
          tell(
            { kind: 'handed', count: 1, name: mate.first, undo: me.role === 'owner' },
            giveTo(holder?.id ?? null),
          ),
      ),
    onDone: () =>
      void act(
        () => patch({ status: 'done' }),
        () => {
          tell({ kind: 'done', count: 1, undo: true }, () => patch({ status: 'open' }));
          p.onGone();
        },
      ),
    onSnooze: (until: string) =>
      void act(
        () => patch({ snoozedUntil: until }),
        () => {
          p.setSheet(null);
          tell(
            { kind: 'snoozed', count: 1, when: backAt(t, p.locale, until, Date.now()), undo: true },
            () => patch({ snoozedUntil: null }),
          );
          p.onGone();
        },
      ),
  };
}
