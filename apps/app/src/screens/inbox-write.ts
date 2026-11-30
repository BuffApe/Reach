/**
 * The new email, a forward and a draft opened again (C-111), `/inbox/new`: the draft is kept on the
 * server as she types (so a phone's draft is finished on a computer), "Send" waits a few seconds
 * with Undo and then goes through the sending gate as one-to-one mail, and someone who asked to stop
 * email is asked about first. Closing keeps the draft; an empty one is let go.
 */
import { useShell } from '@buffcore/app-shell';
import { useLocale, useT } from '@buffcore/i18n/react';
import { useAction } from '@buffcore/sdk/react';
import { useEffect, useRef, useState } from 'react';
import {
  deleteDraft,
  getThread,
  list,
  listDrafts,
  listSent,
  saveDraft,
  write,
} from '../../../../packages/conversations/src/contract.ts';
import type { Member } from './inbox-data.ts';
import { reminderOf } from './inbox-remind-props.ts';
import { limitOf, noop } from './inbox-thread-parts.ts';
import type { InboxToastProps } from './inbox-types.ts';
import { backAt } from './inbox-words.ts';
import { emailCost } from './rate.ts';
import { useSize } from './size.tsx';
import { fromOf, recipientOf, useFromLines, useSuggestions } from './write-data.ts';
import { SAVE_MS, UNDO_MS } from './write-delays.ts';
import { pickAnyFile } from './write-pick.ts';
import { FRESH, SCREEN, type Screen } from './write-screen.ts';
import type { WriteViewProps } from './write-types.ts';
import {
  added,
  blank,
  type Device,
  empty,
  everyone,
  keptBody,
  ready,
  sendBody,
  stopsIn,
  tooBig,
  type Who,
  type Work,
} from './write-work.ts';

export function useInboxWrite(
  on: boolean,
  me: Member,
  go: { open: () => void; close: () => void },
) {
  const { api } = useShell();
  const t = useT();
  const { locale } = useLocale();
  const size = useSize();
  const device: Device = size === 'desktop' ? 'computer' : size;
  const paths = [list.path, listDrafts.path, listSent.path, getThread.path];
  const doSave = useAction(api, saveDraft, [listDrafts.path]);
  const doDelete = useAction(api, deleteDraft, [listDrafts.path]);
  const doWrite = useAction(api, write, paths);
  const [work, setWork] = useState<Work | null>(null);
  const [screen, setScreen] = useState<Screen>(SCREEN);
  const [toast, setToast] = useState<InboxToastProps | undefined>();
  const [offline, setOffline] = useState(false);
  const undo = useRef<(() => void) | null>(null);
  const pending = useRef<{ timer: ReturnType<typeof setTimeout>; go: () => Promise<void> } | null>(
    null,
  );
  const saved = useRef<string>(FRESH);
  const from = useFromLines(me, work !== null);
  const typed = useSuggestions(screen.typed, work ? everyone(work).map((one) => one.address) : []);

  /** Open a draft in the composer: a blank one, a forward, or one kept earlier. */
  const start = (next: Work, more: Partial<Screen> = {}, there = false) => {
    saved.current = FRESH;
    setWork(next);
    setScreen({ ...SCREEN, copies: next.cc.length + next.bcc.length > 0, ...more });
    setToast(undefined);
    if (!there) go.open();
  };

  /** Keep what is on the draft now, not a moment from now: she is leaving it. */
  const keep = (w: Work) => {
    if (
      JSON.stringify(keptBody(w, device)) === saved.current ||
      (empty(w) && saved.current === FRESH)
    )
      return;
    void (
      empty(w)
        ? doDelete.mutateAsync({ params: { id: w.id } })
        : doSave.mutateAsync({ params: { id: w.id }, body: keptBody(w, device) })
    ).catch(() => undefined);
  };

  // Opened by its address, with nothing started: a blank email. Left by it: what she wrote is kept.
  // biome-ignore lint/correctness/useExhaustiveDependencies: only the address opening it matters
  useEffect(() => {
    if (on && !work) start(blank(device, null), {}, true);
    if (!on && work) {
      keep(work);
      setWork(null);
    }
  }, [on]);

  // Kept as she types, a moment after she stops; one with nothing in it keeps nothing.
  useEffect(() => {
    if (!work) return;
    const body = JSON.stringify(keptBody(work, device));
    if (body === saved.current) return;
    if (empty(work) && saved.current === FRESH) return;
    const timer = setTimeout(() => {
      const run = empty(work)
        ? doDelete.mutateAsync({ params: { id: work.id } })
        : doSave.mutateAsync({ params: { id: work.id }, body: keptBody(work, device) });
      run.then(
        () => {
          saved.current = body;
          setOffline(false);
        },
        () => setOffline(true),
      );
    }, SAVE_MS);
    return () => clearTimeout(timer);
  }, [work, device, doSave, doDelete]);

  // Leaving the inbox with a send waiting sends it now: nothing she sent is lost.
  useEffect(
    () => () => {
      const waiting = pending.current;
      if (waiting) {
        clearTimeout(waiting.timer);
        void waiting.go();
      }
    },
    [],
  );

  const change = (f: (w: Work) => Work) => setWork((w) => (w ? f(w) : w) as Work | null);
  const line = work && (work.lineId ?? from.froms[0]?.id ?? null);

  /** It goes: the gate checks it, and what it says is told here; she gets her email back when it did not. */
  const deliver = async (sent: Work, lineId: string, stopOk: boolean) => {
    pending.current = null;
    const bounce = (back: Work, more: Partial<Screen>, say?: InboxToastProps) => {
      start(back, more);
      if (say) setToast(say);
    };
    try {
      const answer = await doWrite.mutateAsync({ body: sendBody(sent, lineId, stopOk) });
      if (answer.sent) return;
      if (answer.asking.length > 0) {
        const mark = (list: Who[]) =>
          list.map((one) => ({ ...one, stopped: answer.asking.includes(one.address) }));
        bounce(
          { ...sent, to: mark(sent.to), cc: mark(sent.cc), bcc: mark(sent.bcc) },
          { asking: true },
        );
      } else {
        bounce(sent, { failed: true }, { kind: 'not-sent', name: answer.why ?? '' });
      }
    } catch (error) {
      bounce(
        sent,
        { failed: true },
        { kind: 'not-sent', name: error instanceof Error ? error.message : '' },
      );
    }
  };

  const send = (stopOk: boolean) => {
    if (!work || !line || !ready(work)) return;
    // Someone asked us to stop: she decides first.
    if (!stopOk && stopsIn(work).length > 0) {
      setScreen((s) => ({ ...s, asking: true }));
      return;
    }
    const sent = work;
    const first = sent.to[0];
    const fresh = sent.to.some((one) => one.personId === null);
    setWork(null);
    go.close();
    const go_ = () => deliver(sent, line, stopOk);
    const timer = setTimeout(() => void go_(), UNDO_MS);
    pending.current = { timer, go: go_ };
    undo.current = () => {
      clearTimeout(timer);
      pending.current = null;
      start(sent);
    };
    setToast({
      kind: fresh ? 'sent-new' : 'sent',
      name: first?.name ?? first?.address ?? '',
      undo: true,
    });
  };

  /** Closing keeps the draft, and says so; one with nothing in it is let go. */
  const close = () => {
    if (work) keep(work);
    if (work && !empty(work)) setToast({ kind: 'kept' });
    setWork(null);
    go.close();
  };

  const attach = async () => {
    const file = await pickAnyFile();
    if (!file) return;
    change((w) => ({
      ...w,
      files: [
        ...w.files,
        { id: `${w.files.length + 1}-${file.name}`, name: file.name, bytes: file.bytes },
      ],
    }));
  };

  const view: WriteViewProps | undefined = work
    ? {
        forwarding: screen.forwarding,
        from: fromOf(from.froms, work.lineId),
        fromWho: { name: me.name, team: true },
        fromChoices: from.froms,
        to: work.to.map(recipientOf),
        cc: work.cc.map(recipientOf),
        bcc: work.bcc.map(recipientOf),
        field: screen.field,
        typed: screen.typed,
        suggestions: typed.map(recipientOf),
        copies: screen.copies,
        subject: work.subject,
        body: work.body,
        files: work.files.map((f) => ({
          id: f.id,
          name: f.name,
          size: `${new Intl.NumberFormat(locale, { style: 'unit', unit: 'kilobyte', maximumFractionDigits: 0 }).format(f.bytes / 1024)}`,
          state: tooBig(work) ? ('too-big' as const) : undefined,
        })),
        cost: emailCost(locale, everyone(work).length),
        limit: limitOf(locale),
        stopped: stopsIn(work).map((one) => ({ name: one.name ?? one.address })),
        asking: screen.asking,
        status: offline ? 'offline' : screen.failed ? 'failed' : 'editing',
        ready: ready(work) && line !== null,
        held: tooBig(work) ? 'too-big' : undefined,
        sendAt: work.sendAt ? backAt(t, locale, work.sendAt, Date.now()) : undefined,
        sheet: screen.sheet,
        laterChoices: [],
        ...reminderOf(t, locale, work, (at) => {
          change((w) => ({ ...w, remindAt: at }));
          setScreen((s) => ({ ...s, sheet: null }));
        }),
        attachChoices: [],
        load: from.load as 'loading' | 'ready' | 'error',
        offline,
        onClose: close,
        onField: (field) => setScreen((s) => ({ ...s, field, copies: s.copies || field !== 'to' })),
        onType: (text) => setScreen((s) => ({ ...s, typed: text })),
        onAdd: (who) => {
          const one = typed.find((x) => x.address === who) ?? {
            address: who.trim().toLowerCase(),
            name: null,
            personId: null,
          };
          change((w) => ({ ...w, [screen.field]: added(w[screen.field], one) }));
          setScreen((s) => ({ ...s, typed: '', asking: false, failed: false }));
        },
        onRemove: (field, who) =>
          change((w) => ({ ...w, [field]: w[field].filter((one) => one.address !== who) })),
        onCopies: () => setScreen((s) => ({ ...s, copies: true })),
        onFrom: (id) => {
          change((w) => ({ ...w, lineId: id }));
          setScreen((s) => ({ ...s, sheet: null }));
        },
        onSubject: (text) => change((w) => ({ ...w, subject: text })),
        onBody: (text) => change((w) => ({ ...w, body: text })),
        onAttach: () => void attach(),
        onUnattach: (id) => change((w) => ({ ...w, files: w.files.filter((f) => f.id !== id) })),
        onSheet: (sheet) =>
          sheet === 'attach' ? void attach() : setScreen((s) => ({ ...s, sheet })),
        // Send later has no times to offer yet, so its control is not shown.
        onLater: noop,
        onSend: () => send(false),
        onSendAnyway: () => send(true),
        onAskCancel: () => setScreen((s) => ({ ...s, asking: false })),
      }
    : undefined;

  return {
    view,
    start,
    toast,
    onUndo: () => {
      undo.current?.();
      undo.current = null;
      setToast(undefined);
    },
    onToastGone: () => setToast(undefined),
  };
}
