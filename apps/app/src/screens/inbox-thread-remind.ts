/**
 * "Remind me if no reply" on a conversation (C-116), `/inbox/[id]`: the time she picks for the reply
 * she is writing (sent with it), and the line that says a reminder came back, with "Cancel reminder".
 * It only ever reminds her: nothing is written to the person. The new email's own is
 * `inbox-remind-props.ts`.
 */
import { useShell } from '@buffcore/app-shell';
import type { T } from '@buffcore/i18n';
import { useAction } from '@buffcore/sdk/react';
import { useState } from 'react';
import { cancelReminder } from '../../../../packages/conversations/src/contract.ts';
import { remindChoices, remindDates, sinceDay } from './inbox-remind.ts';
import type { Act } from './inbox-thread-act.ts';
import type { InboxToastProps } from './inbox-types.ts';
import { backAt } from './inbox-words.ts';
import type { ThreadViewProps } from './thread-view-types.ts';

/** What a conversation's reminder needs of the screen around it. */
export interface ThreadReminding {
  id: string;
  /** Since which day no one answered, when her reminder came back (ISO); none otherwise. */
  since: string | null | undefined;
  t: T;
  locale: string;
  now: number;
  /** The routes to read again after ending one. */
  paths: string[];
  act: Act;
  tell: (next: InboxToastProps) => void;
  setSheet: (sheet: ThreadViewProps['sheet']) => void;
}

export function useThreadReminder(w: ThreadReminding) {
  const { api } = useShell();
  const doCancel = useAction(api, cancelReminder, w.paths);
  // What she picked belongs to this conversation: another one starts with none.
  const [picked, setPicked] = useState<{ id: string; at: string } | null>(null);
  const at = picked?.id === w.id ? picked.at : null;
  return {
    /** The time she picked for the reply she is writing, sent with it. */
    at,
    /** The reply went (or she changed her mind): no reminder is waiting to be sent. */
    clear: () => setPicked(null),
    /** The reply composer's: the day it would come back, and the bell that opens the choices. */
    composer: {
      on: at ? backAt(w.t, w.locale, at, w.now) : undefined,
      open: () => w.setSheet('remind'),
    },
    /** The thread's: the choices, what picking does, and the line when one came back. */
    props: {
      remindChoices: remindChoices(w.t, w.locale, w.now),
      remindDates: remindDates(w.locale, w.now),
      ...(w.since ? { noReplySince: sinceDay(w.locale, w.since, w.now) } : {}),
      onRemind: (next: string | null) => {
        setPicked(next ? { id: w.id, at: next } : null);
        w.setSheet(null);
      },
      onCancelReminder: () =>
        void w.act(
          () => doCancel.mutateAsync({ params: { id: w.id } }),
          () => w.tell({ kind: 'reminder' }),
        ),
    } satisfies Partial<ThreadViewProps>,
  };
}
