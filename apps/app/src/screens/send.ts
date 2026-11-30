import { useShell } from '@buffcore/app-shell';
import { useLocale, useT } from '@buffcore/i18n/react';
import { useAction, useRoute } from '@buffcore/sdk/react';
import { listFlows } from 'flows-extension/contract';
import { listUpdates, startUpdate } from 'flows-extension/update-contract';
import { useState } from 'react';
import { stateOf } from './flows-data.ts';
import { usePlaybookSummary } from './playbooks-list-data.ts';
import type { SendViewProps, UpdateStatus } from './SendView.tsx';
import { loadOf } from './topics.ts';
import { hourText, SEND_HOUR } from './update-words.ts';
import { writeToUs } from './write-to-us.ts';

/** Where an entry leads: an update to open, the flows, and the templates. */
export interface SendGo {
  onOpen: (id: string) => void;
  onFlows: () => void;
  onTemplates: () => void;
  /** The ready-made playbooks (C-033). */
  onPlaybooks: () => void;
  /** "See why" while sending is paused: the results of the update whose numbers paused it (C-016). */
  onPaused: (updateId: string) => void;
}

/**
 * What to tell people (C-013, the top of Reaches): the box she says it in, the release note she may paste,
 * and the updates she has made. Tapping "Draft it" starts an update (Reach picks the people, the line and the
 * time, and the AI writes the draft) and opens it. Nothing is sent from here.
 */
export function useSend(go: SendGo): SendViewProps {
  const t = useT();
  const { locale } = useLocale();
  const { api } = useShell();
  const updates = useRoute(api, listUpdates, {});
  const flows = useRoute(api, listFlows, {});
  const playbooks = usePlaybookSummary();
  const start = useAction(api, startUpdate, [listUpdates.path]);
  const [intent, setIntent] = useState('');
  const [note, setNote] = useState('');

  const items = flows.data?.items ?? [];
  const states = items.map(stateOf);
  const people = new Intl.NumberFormat(locale);
  // Sending paused for bounces or spam marks (C-016): she can still draft, and sees why from here.
  const paused = updates.data?.paused;
  return {
    intent,
    note,
    // Reach's team paused it (C-130): their words and Write to us, which opens a mail; no "see why", since only they lift it.
    ...(paused
      ? {
          paused: true,
          pausedBy: paused.by,
          onPaused: () =>
            paused.by === 'reach' ? writeToUs(paused.support) : go.onPaused(paused.updateId),
        }
      : {}),
    recent: (updates.data?.updates ?? []).map((one) => {
      // Only a draft exists until C-015; the others are named by the views already.
      const status: UpdateStatus = one.status;
      return {
        id: one.id,
        subject: one.subject || t('app.update.title'),
        status,
        help: t(`app.send.help.${status}`, {
          time: hourText(locale, SEND_HOUR),
          people: people.format(one.agreed),
        }),
      };
    }),
    flows: {
      help:
        items.length > 0
          ? t('app.flows.summary', {
              running: states.filter((s) => s === 'running').length,
              waiting: states.filter((s) => s === 'waiting').length,
            })
          : t('app.reaches.flowsHelp'),
      onOpen: go.onFlows,
    },
    templates: { onOpen: go.onTemplates },
    // How many playbooks are on (the two starters among them); the row waits until the list has come.
    ...(playbooks.on === undefined
      ? {}
      : {
          playbooks: {
            help: t('app.playbooks.summary', { on: playbooks.on }),
            onOpen: go.onPlaybooks,
          },
        }),
    load: loadOf(updates.isPending, updates.isError || start.isError),
    onRetry: () => {
      start.reset();
      void updates.refetch();
    },
    onIntent: setIntent,
    onNote: setNote,
    onDraft: () => {
      if (intent.trim() === '' || start.isPending) return;
      start.mutate(
        { body: { intent: intent.trim(), note: note.trim() } },
        { onSuccess: (answer) => go.onOpen(answer.update.id) },
      );
    },
    onOpen: go.onOpen,
  };
}
