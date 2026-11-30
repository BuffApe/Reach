/**
 * One conversation (C-020), `/inbox/[id]`: its timeline, who holds it, the person it is with and
 * what she may do, from `conversations` and `contacts`; how its mail reads is `inbox-thread-mail.ts`
 * (C-112); a reply's Cc and Bcc, files, Reply all and Forward are `inbox-reply.ts` (C-111); "Remind
 * me if no reply" is `inbox-thread-remind.ts` (C-116). What belongs to a later change (Send later)
 * is not offered: the composer hides that control until it works.
 */
import { useShell } from '@buffcore/app-shell';
import { useLocale, useT } from '@buffcore/i18n/react';
import { useAction, useRoute } from '@buffcore/sdk/react';
import { listLines } from 'channels-extension/contract';
import { getPerson } from 'contacts-extension/contract';
import { useState } from 'react';
import {
  getThread,
  list,
  listDrafts,
  listSent,
  reply,
  write,
} from '../../../../packages/conversations/src/contract.ts';
import { PAGE, useMembers } from './inbox-data.ts';
import { entriesOf, holdingOf, localOf, personOf } from './inbox-entries.ts';
import { forwardOf, replyAsWrite, useReplyExtras } from './inbox-reply.ts';
import { useThreadActions } from './inbox-thread-act.ts';
import { useThreadAi } from './inbox-thread-ai.ts';
import { canReplyAs, composerOf } from './inbox-thread-composer.ts';
import { linesOf } from './inbox-thread-lines.ts';
import { useThreadMail } from './inbox-thread-mail.ts';
import { limitOf, noop, type ThreadGoes } from './inbox-thread-parts.ts';
import { useThreadReminder } from './inbox-thread-remind.ts';
import { mentionableOf, useReplyDraft, useSecondReply, whileOpen } from './inbox-thread-team.ts';
import type { InboxToastProps } from './inbox-types.ts';
import { backAt, countOf, snoozeTimes } from './inbox-words.ts';
import { useSize } from './size.tsx';
import { foldOf } from './thread-fold.ts';
import type { ThreadViewProps } from './thread-view-types.ts';

/**
 * The thread's view props, with every action wired to `conversations`: Hold, Take and Hand to,
 * Snooze and Done, and the composer's Reply (through the sending gate) and Note. `onGone` is where
 * she goes when it is done on a phone.
 */
export function useInboxThread(
  id: string,
  onGone: () => void,
  onUpdate: (updateId: string) => void = noop,
  goes: ThreadGoes = { onForward: noop, onOpen: noop },
) {
  const { api } = useShell();
  const t = useT();
  const { locale } = useLocale();
  const { members, me } = useMembers();
  const now = Date.now();
  const on = id !== '';
  const read = useRoute(api, getThread, { params: { id } }, whileOpen(on));
  const thread = read.data?.thread;
  const answers = read.data?.answers;
  const said = useRoute(
    api,
    getPerson,
    { params: { id: thread?.personId ?? '' } },
    { enabled: Boolean(thread?.personId) },
  );
  const all = useRoute(api, list, { query: { view: 'all', limit: PAGE } }, { enabled: on });
  const lines = useRoute(api, listLines, { query: { limit: PAGE } }, { enabled: on });
  const paths = [getThread.path, list.path];
  const doReply = useAction(api, reply, paths);
  const doWrite = useAction(api, write, [...paths, listDrafts.path, listSent.path]);
  const [mode, setMode] = useState<'reply' | 'note'>('reply');
  const [body, setBody] = useState('');
  const [sheet, setSheet] = useState<ThreadViewProps['sheet']>(null);
  // Notes name teammates, a second reply asks first, and her reply is kept as a draft while she
  // writes it, so a teammate sees "Maya is replying" (C-114).
  const team = mentionableOf(members, me);
  const second = useSecondReply(read.data?.replied, members, locale);
  const draft = useReplyDraft(id, body, mode === 'reply' && canReplyAs(me));
  const extras = useReplyExtras(id, read.data, () => setSheet('copies'));
  const first = useRoute(
    api,
    getThread,
    { params: { id: thread?.forwardedFrom ?? '' } },
    { enabled: Boolean(thread?.forwardedFrom) },
  );
  const [earlier, setEarlier] = useState(false);
  const [toast, setToast] = useState<InboxToastProps | undefined>();
  const [undo, setUndo] = useState<(() => Promise<unknown>) | null>(null);
  /** She tried to pick it up and someone had it (`raced`: it was free when she looked; else `denied`). */
  const [lost, setLost] = useState<{ id: string; kind: 'raced' | 'denied' } | undefined>();

  const email = said.data?.person.consent.find((c) => c.channel === 'email');
  const agreedText =
    said.data?.person.consent.find((c) => c.channel === 'text')?.state === 'agreed';
  const stopped = email?.state === 'stopped';
  const mate = members.find((m) => m.id !== me.id && m.role !== 'watcher');
  const holder = members.find((m) => m.id === thread?.holder?.memberId);
  const holding = holdingOf(holder, me.id);
  // Mail to a teammate's own address is theirs from the start: no Take it, only a note (C-021).
  const line = lines.data?.items.find((x) => x.id === thread?.lineId);
  const addressOwner =
    line?.personal && line.ownerId ? members.find((m) => m.id === line.ownerId) : undefined;
  const own = addressOwner && addressOwner.id !== me.id ? addressOwner.first : undefined;
  const theirs = lost?.id === id ? lost.kind : undefined;
  const words = { t, locale, now, members, addressOf: line?.personal ? line.ownerId : null };
  const person = personOf(
    read.data,
    {
      conversations: countOf(
        locale,
        (all.data?.items ?? []).filter((x) => x.personId === thread?.personId && thread?.personId)
          .length,
      ),
      consent: email ? t(`app.thread.person.consent.${email.state}`) : undefined,
      // What they are to the business (C-115): New until a member sorts them.
      kind: said.data ? t(`app.kind.${said.data.person.kind ?? 'new'}`) : undefined,
    },
    words,
  );
  const faceOfThem = { name: person.name };

  const tell = (next: InboxToastProps, back?: () => Promise<unknown>) => {
    setToast(next);
    setUndo(back ? () => back : null);
  };
  /** Ask `conversations`; a refusal is said in the toast, with the server's own sentence. */
  const act = async <T>(
    run: () => Promise<T>,
    then: (answer: T) => void,
    failed?: (error: unknown) => void,
  ) => {
    try {
      then(await run());
    } catch (error) {
      if (failed) failed(error);
      else tell({ kind: 'not-sent', name: error instanceof Error ? error.message : '' });
    }
  };
  const reading = useThreadMail({ id, read: read.data, first: person.first, locale, tell, act });
  const all_entries = read.data ? entriesOf(read.data, faceOfThem, words, reading.state) : [];
  const shown = foldOf(all_entries, { phone: useSize() === 'phone', whole: earlier });

  const acts = useThreadActions({
    id,
    paths,
    act,
    tell,
    holder,
    mate,
    me,
    locale,
    refetch: read.refetch,
    setLost,
    setBody,
    setSheet,
    onGone,
  });

  const remind = useThreadReminder({
    id,
    since: thread?.noReplySince,
    t,
    locale,
    now,
    paths,
    act,
    tell,
    setSheet,
  });

  const sent = (answer: { sent: boolean; why: string | null }) => {
    if (answer.sent) {
      setBody('');
      draft.drop();
      extras.clear();
      remind.clear();
      tell({ kind: 'sent', name: person.first });
    } else {
      tell({ kind: 'not-sent', name: answer.why ?? '' });
    }
  };
  /**
   * A plain reply is `conversations.reply`; one with copies or files, and a reply all, is a `write`
   * from the address the mail came to, to the person and to whom she copied. Someone who asked to
   * stop has been told in the composer (`optedOut`), so sending is her call.
   */
  const writing = extras.extra ? replyAsWrite(read.data, extras, body, stopped, remind.at) : null;
  const send = () => {
    second.close();
    return writing
      ? act(() => doWrite.mutateAsync({ body: writing }), sent)
      : act(
          () => doReply.mutateAsync({ params: { id }, body: { text: body, remindAt: remind.at } }),
          sent,
        );
  };

  const replying = members.find((m) => m.id === read.data?.replying[0]);
  const forward = () => {
    const next = forwardOf(read.data, line, me.id, { name: person.name, locale });
    if (next) goes.onForward(next.work, next.forwarding);
  };

  const withAi = { id, on, me, members, locale, first: person.first, read: read.data };
  const ai = useThreadAi({
    ...withAi,
    said: said.data?.person,
    body,
    setBody,
    toReply: () => setMode('reply'),
    // Ask first (C-075): her one tap sends the draft as her reply, through the same gate as her own Send.
    send: (text) =>
      void act(() => doReply.mutateAsync({ params: { id }, body: { text, remindAt: null } }), sent),
    onTeach: goes.onTeach ?? noop,
    onDial: goes.onDial ?? noop,
  });
  const composer = composerOf({
    mode,
    body,
    me,
    lineAddress: thread?.lineAddress ?? null,
    person,
    locale,
    stopped,
    extras,
    team,
    second,
    onMode: setMode,
    onBody: setBody,
    onNote: (text, mentions) => void acts.note(text, mentions),
    onReply: () => void send(),
    remind: remind.composer,
  });

  const view: ThreadViewProps = {
    subject: thread?.lineAddress ?? t('app.inbox.noSubject'),
    person,
    address: localOf(thread?.lineAddress ?? null),
    entries: shown.entries,
    earlier: shown.earlier,
    holding,
    role: me.role,
    raced: theirs === 'raced',
    denied: theirs === 'denied',
    own,
    handTo: me.role === 'watcher' ? undefined : mate?.first,
    ...linesOf({
      t,
      locale,
      stopped,
      stoppedAt: email?.at,
      agreedText,
      answers,
      replying,
      forwardedFrom: thread?.forwardedFrom,
      first: first.data,
    }),
    others: extras.others,
    replyAll: extras.replyAll,
    composer,
    ai,
    sheet,
    snoozeOptions: snoozeTimes(now).map((at) => ({ id: at, label: backAt(t, locale, at, now) })),
    ...remind.props,
    attachChoices: [],
    laterChoices: [],
    limit: limitOf(locale),
    mail: reading.mail,
    spam: reading.spam,
    file: reading.file,
    load: read.isError ? 'error' : read.isPending ? 'loading' : 'ready',
    onRetry: () => void read.refetch(),
    onBack: onGone,
    onEarlier: () => setEarlier(true),
    onHold: () => void acts.hold('held'),
    onTake: () => void acts.hold('took'),
    onHand: acts.onHand,
    onDone: acts.onDone,
    onSheet: setSheet,
    onSnooze: acts.onSnooze,
    onUpdate: () => answers && onUpdate(answers.updateId),
    onNotSpam: reading.onNotSpam,
    onForwardedFrom: () => thread?.forwardedFrom && goes.onOpen(thread.forwardedFrom),
    onReplyAll: extras.onReplyAll,
    onForward: () => forward(),
    onFileClose: reading.onFileClose,
    onAttachFile: noop,
    onLaterAt: noop,
  };
  return {
    view: on ? view : undefined,
    toast,
    onUndo: () => {
      void undo?.();
      setToast(undefined);
      setUndo(null);
    },
    onToastGone: () => setToast(undefined),
  };
}
