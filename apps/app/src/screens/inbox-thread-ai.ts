/**
 * The AI on one conversation (C-022), `/inbox/[id]`: `get_ai` read while it is open (again every few
 * seconds while a draft is on its way), and what she does about it asked of `conversations` and
 * `contacts`. "Use this draft" puts the draft in her reply and nothing more: only her own Send sends it
 * (`markSent` on the server). A kind for a new person is a question: Yes sets it, No throws it away.
 * Whatever the server refuses (someone held the mail meanwhile) just reads again; the question goes away.
 */
import { useShell } from '@buffcore/app-shell';
import type { RouteOutput } from '@buffcore/contracts';
import { useT } from '@buffcore/i18n/react';
import { useAction, useRoute } from '@buffcore/sdk/react';
import { dismissKindSuggestion, getKinds, getPerson, setKind } from 'contacts-extension/contract';
import { useRef, useState } from 'react';
import {
  answerDraft,
  answerFor,
  getAi,
  listAi,
  retry,
  unfile,
} from '../../../../packages/conversations/src/ai-contract.ts';
import { getThread, list } from '../../../../packages/conversations/src/contract.ts';
import { aiShownOf } from './inbox-ai-props.ts';
import type { Member } from './inbox-data.ts';
import type { ThreadAiProps } from './thread-ai-types.ts';

/** What the AI's thread needs of the one that holds it. */
export interface AiWiring {
  id: string;
  /** Whether a conversation is open at all. */
  on: boolean;
  me: Member;
  members: readonly Member[];
  locale: string;
  /** The first name of the person the mail is with. */
  first: string;
  /** The conversation as read: who replied last, and who the mail is with. */
  read: RouteOutput<typeof getThread> | undefined;
  /** That person, when they are one of her people: what they are and what Reach suggests. */
  said: RouteOutput<typeof getPerson>['person'] | undefined;
  body: string;
  setBody: (text: string) => void;
  /** She writes it herself: her reply is where she is. */
  toReply: () => void;
  /** Ask first (C-075): send these words as her reply. */
  send: (text: string) => void;
  onTeach: () => void;
  /** "See the dial": the kind's dial on More › The AI. */
  onDial: (kind: string) => void;
}

type Draft = NonNullable<RouteOutput<typeof getAi>['draft']>;

export function useThreadAi(w: AiWiring): ThreadAiProps | undefined {
  const { api } = useShell();
  const t = useT();
  const { id } = w;
  const mine = w.me.role !== 'watcher';
  const read = useRoute(
    api,
    getAi,
    { params: { id } },
    {
      enabled: w.on && mine,
      refetchInterval: (query) => (query.state.data?.status === 'drafting' ? 4_000 : false),
    },
  );
  const paths = [getAi.path, listAi.path, getThread.path, list.path];
  const doDraft = useAction(api, answerDraft, paths);
  const doFor = useAction(api, answerFor, paths);
  const doUnfile = useAction(api, unfile, paths);
  const doRetry = useAction(api, retry, paths);
  const kindPaths = [...paths, getPerson.path, getKinds.path];
  const doKind = useAction(api, setKind, kindPaths);
  const doNo = useAction(api, dismissKindSuggestion, kindPaths);
  const [open, setOpen] = useState<string | null>(null);
  // What her reply held before the draft went in, so Undo gives it back.
  const before = useRef('');
  const ai = read.data;
  if (!ai || !mine) return undefined;

  const run = async (go: () => Promise<unknown>) => {
    try {
      await go();
    } catch {
      void read.refetch();
    }
  };
  const to = (action: 'use' | 'unuse' | 'away' | 'remember') =>
    doDraft.mutateAsync({ params: { id }, body: { action } });
  /** Her reply holds the draft's words, after what she had written. */
  const put = (d: Draft) => {
    before.current = w.body;
    w.toReply();
    w.setBody(w.body.trim() === '' ? d.body : `${w.body.trimEnd()}\n\n${d.body}`);
  };
  const draft = ai.draft;
  const ready = draft && draft.state !== 'sent' ? draft : undefined;
  const personId = w.read?.thread.personId;
  const asked = w.said && w.said.kind === null ? w.said.suggestion : null;
  const shown = aiShownOf({
    ai,
    locale: w.locale,
    now: Date.now(),
    members: w.members,
    me: w.me,
    first: w.first,
    replied: w.read?.replied,
    holder: w.read?.thread.holder?.memberId ?? null,
    open: open === id,
    asked: asked ? { kind: t(`app.kind.${asked.kind}`), why: asked.why } : null,
    someone: t('app.team.someone'),
    dialWords: (kind, setting) => ({
      label: t(`app.aiDial.kind.${kind}`),
      setting: t(`design.dial.${setting}`),
    }),
  });
  return {
    ...shown,
    onWhy: () => setOpen(open === id ? null : id),
    onUse: () =>
      void run(async () => {
        if (!ready?.body) return;
        await to('use');
        put(ready);
      }),
    // Ask first: it is marked used, then goes as her reply; only her tap does it, never the AI.
    onSend: () =>
      void run(async () => {
        if (!ready?.body) return;
        await to('use');
        w.send(ready.body);
      }),
    onDial: () => {
      if (ai.sort) w.onDial(ai.sort.dial.kind);
    },
    onUnuse: () =>
      void run(async () => {
        await to('unuse');
        if (ready && w.body.endsWith(ready.body)) w.setBody(before.current);
      }),
    onEdit: () =>
      void run(async () => {
        if (!ready?.body) return;
        put(ready);
        await to('away');
      }),
    onDismiss: () => void run(() => to('away')),
    onWrite: () =>
      void run(async () => {
        w.toReply();
        await to('away');
      }),
    onRemember: () => void run(() => to('remember')),
    onFor: (yes) =>
      void run(() => doFor.mutateAsync({ params: { id }, body: { answer: yes ? 'yes' : 'no' } })),
    onKind: (yes) =>
      void run(() => {
        if (!personId || !asked) return Promise.resolve();
        const params = { id: personId };
        return yes
          ? doKind.mutateAsync({ params, body: { kind: asked.kind as never } })
          : doNo.mutateAsync({ params });
      }),
    onUnfile: () => void run(() => doUnfile.mutateAsync({ params: { id }, body: {} })),
    onTeach: w.onTeach,
    onRetry: () => void run(() => doRetry.mutateAsync({ params: { id }, body: {} })),
  };
}
