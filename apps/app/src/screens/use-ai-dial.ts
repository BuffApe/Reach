/**
 * The AI (More › The AI): its one switch on top (C-032), what it did this week with the way to its record,
 * and the dial for each kind of mail (C-075). `knowledge.ai_dials` says every dial and who moved it,
 * `conversations.list_ai_kinds` what fell into each kind this week. Only the Owner switches the AI and
 * moves a dial (`set_ai_switch`, `set_ai_dial`); anyone else reads them and is told who can. A switch or a
 * move that didn't save keeps what it was and says so with Try again. A kind's dial opens in a sheet, from
 * its row or from a thread's "See the dial".
 */
import { useShell } from '@buffcore/app-shell';
import { useLocale, useT } from '@buffcore/i18n/react';
import { useAction, useRoute } from '@buffcore/sdk/react';
import { aiDials, aiState, setAiDial, setAiSwitch } from 'knowledge-extension/contract';
import { useState } from 'react';
import { getAi, listAi } from '../../../../packages/conversations/src/ai-contract.ts';
import {
  listKinds,
  listRecord,
} from '../../../../packages/conversations/src/ai-record-contract.ts';
import type { AiDialViewProps } from './AiDialView.tsx';
import { rowOf } from './ai-dial-words.ts';
import { offOf, weekOf, weekStart } from './ai-record-words.ts';
import { useMembers } from './inbox-data.ts';
import { useOwner, useWorkspace } from './use-workspace.ts';
import { useOnline } from './use-workspaces.ts';

/** Where the screen goes: back to More, on to what it did, and which kind's dial is open first. */
export interface DialNav {
  back: () => void;
  record: () => void;
  /** A kind named in the address (a thread's "See the dial"). */
  open?: string;
}

type Setting = AiDialViewProps['rows'][number]['setting'];

export function useAiDial(nav: DialNav): AiDialViewProps {
  const { api } = useShell();
  const t = useT();
  const { locale } = useLocale();
  const { isOwner } = useWorkspace();
  const owner = useOwner();
  const { members } = useMembers();
  const online = useOnline();
  const [weekFrom] = useState(() => weekStart(Date.now()));
  const state = useRoute(api, aiState, {});
  const dials = useRoute(api, aiDials, {});
  const kinds = useRoute(api, listKinds, { query: { weekFrom } });
  const record = useRoute(api, listRecord, { query: { limit: 1, weekFrom } });
  const everywhere = [getAi.path, listAi.path, listRecord.path, listKinds.path];
  const change = useAction(api, setAiSwitch, [aiState.path, ...everywhere]);
  const move = useAction(api, setAiDial, [aiDials.path, ...everywhere]);
  // The state a switch tried and could not save; the switch itself stays as the server has it.
  const [failed, setFailed] = useState<boolean | null>(null);
  // The kind whose dial is open, and a move that did not save (the dial stays where the server has it).
  const [open, setOpen] = useState<string | undefined>(nav.open);
  const [unsaved, setUnsaved] = useState<{ kind: string; setting: Setting } | null>(null);

  const turn = async (on: boolean) => {
    setFailed(null);
    try {
      await change.mutateAsync({ body: { on } });
    } catch {
      setFailed(on);
    }
  };
  const set = async (kind: string, setting: Setting) => {
    setUnsaved(null);
    try {
      await move.mutateAsync({ body: { kind: kind as never, setting } });
    } catch {
      setUnsaved({ kind, setting });
    }
  };
  const now = state.data;
  const week = record.data ? weekOf(t, locale, record.data.week) : undefined;
  const rows =
    dials.data && kinds.data
      ? dials.data.items.map((dial) => rowOf(t, locale, dial, kinds.data, members))
      : [];
  const kept = unsaved && rows.find((row) => row.id === unsaved.kind);
  return {
    rows,
    on: now?.on ?? true,
    off:
      now && !now.on && now.at ? offOf(t, locale, { by: now.by, at: now.at }, members) : undefined,
    owner: isOwner,
    ownerName: owner?.first ?? t('app.team.someone'),
    did: week ? { line: week.line, cost: week.cost } : undefined,
    open,
    // It says the setting it kept: what the server has, which is what the row still shows.
    failed:
      unsaved && kept
        ? {
            label: kept.label,
            setting: kept.options.find((o) => o.id === kept.setting)?.label ?? '',
          }
        : undefined,
    switchFailed: failed !== null,
    load:
      state.isError || dials.isError || kinds.isError
        ? 'error'
        : rows.length > 0 && now
          ? 'ready'
          : 'loading',
    offline: !online,
    onBack: nav.back,
    onRetry: () => {
      void state.refetch();
      void dials.refetch();
      void kinds.refetch();
    },
    onSwitch: (to) => void turn(to),
    onSwitchAgain: () => {
      if (failed !== null) void turn(failed);
    },
    onOpen: (kind) => {
      setUnsaved(null);
      setOpen(kind);
    },
    onClose: () => setOpen(undefined),
    onSet: (kind, setting) => void set(kind, setting),
    onTryAgain: () => {
      if (unsaved) void set(unsaved.kind, unsaved.setting);
    },
    onRecord: nav.record,
    onDismiss: () => {
      setFailed(null);
      setUnsaved(null);
    },
  };
}
