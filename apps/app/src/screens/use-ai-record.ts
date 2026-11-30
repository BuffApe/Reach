/**
 * What the AI did (C-032, More › The AI › What it did): `list_ai_record` read for the rows shown so far
 * (twenty, and twenty more each Show more), by day in the device's zone, and Put it back asked of
 * `conversations` (`unfile`, the same action the thread's own Put it back asks). The rows are the AI's own,
 * so each says what its thread says; a row opens its mail while the mail is there. Switched off, the
 * Owner turns it back on here (`set_ai_switch`), said with Undo for a few seconds (HOME-11).
 */
import { useShell } from '@buffcore/app-shell';
import { useLocale, useT } from '@buffcore/i18n/react';
import { useAction, useRoute } from '@buffcore/sdk/react';
import { aiState, setAiSwitch } from 'knowledge-extension/contract';
import { useRef, useState } from 'react';
import { getAi, listAi, unfile } from '../../../../packages/conversations/src/ai-contract.ts';
import {
  listRecord,
  RECORD_PAGE,
} from '../../../../packages/conversations/src/ai-record-contract.ts';
import { getThread, list } from '../../../../packages/conversations/src/contract.ts';
import type { AiRecordViewProps, RecordToast } from './AiRecordView.tsx';
import { daysOf, type Listed, offOf, weekOf, weekStart } from './ai-record-words.ts';
import { useMembers } from './inbox-data.ts';
import { useWorkspace } from './use-workspace.ts';
import { useOnline } from './use-workspaces.ts';

/** Where the screen goes: back to More › The AI, and into a row's mail. */
export interface RecordNav {
  back: () => void;
  open: (conversationId: string) => void;
}

export function useAiRecord(nav: RecordNav): AiRecordViewProps {
  const { api } = useShell();
  const t = useT();
  const { locale } = useLocale();
  const { isOwner } = useWorkspace();
  const { members, me } = useMembers();
  const online = useOnline();
  const [shown, setShown] = useState(RECORD_PAGE);
  const [toast, setToast] = useState<RecordToast | undefined>();
  const [backOn, setBackOn] = useState(false);
  // The week and the day are worked out once, so a screen left open does not move under her.
  const [now] = useState(() => Date.now());
  const [weekFrom] = useState(() => weekStart(now));
  const read = useRoute(api, listRecord, { query: { limit: shown, weekFrom } });
  const undo = useAction(api, unfile, [
    listRecord.path,
    getAi.path,
    listAi.path,
    getThread.path,
    list.path,
  ]);
  const change = useAction(api, setAiSwitch, [
    aiState.path,
    listRecord.path,
    getAi.path,
    listAi.path,
  ]);
  // On, it says so with Undo; a switch that didn't save leaves the off line as the server has it.
  const turn = async (on: boolean) => {
    try {
      await change.mutateAsync({ body: { on } });
      setBackOn(on);
    } catch {
      setBackOn(false);
    }
  };
  // Show more asks for more rows, and the rows already read stay on the screen while it does.
  const kept = useRef<Listed | undefined>(undefined);
  if (read.data) kept.current = read.data;
  const data = read.data ?? kept.current;

  const onUndo = async (id: string) => {
    const row = data?.items.find((r) => r.id === id);
    if (!row?.conversationId) return;
    try {
      await undo.mutateAsync({ params: { id: row.conversationId }, body: {} });
      setToast({ name: row.name, conv: row.conversationId });
    } catch {
      // Put back meanwhile, or not filed any more: it reads again and says what is so.
      void read.refetch();
    }
  };
  return {
    off: offOf(t, locale, data?.off, members),
    owner: isOwner,
    onOn: () => void turn(true),
    backOn,
    onOff: () => void turn(false),
    week: data ? weekOf(t, locale, data.week) : undefined,
    days: data ? daysOf(t, locale, data.items, members, me, now) : [],
    // Show more says how many it adds: the next page, or what is left of it.
    earlier: Math.min(data?.earlier ?? 0, RECORD_PAGE),
    toast,
    load: !data && read.isError ? 'error' : data ? 'ready' : 'loading',
    offline: !online,
    onBack: nav.back,
    onRetry: () => void read.refetch(),
    onUndo: (id) => void onUndo(id),
    onEarlier: () => setShown((n) => n + RECORD_PAGE),
    onOpen: nav.open,
    onDismiss: () => {
      setToast(undefined);
      setBackOn(false);
    },
  };
}
