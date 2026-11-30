import { useShell } from '@buffcore/app-shell';
import { useLocale, useT } from '@buffcore/i18n/react';
import { useAction, useRoute } from '@buffcore/sdk/react';
import { listLines } from 'channels-extension/contract';
import { getTopics } from 'contacts-extension/contract';
import { getLook } from 'flows-extension/look-contract';
import {
  getUpdate,
  getUpdateCard,
  listUpdates,
  releaseUpdate,
  sendUpdate,
  undoUpdate,
} from 'flows-extension/update-contract';
import { getBalance } from 'reach-extension/contract';
import { useBalance } from './balance.ts';
import { loadOf } from './topics.ts';
import type { UpdateCardViewProps } from './UpdateCardView.tsx';
import { cardFace } from './update-card-face.ts';
import { waitText } from './update-results.ts';
import { useOwner, useWorkspace } from './use-workspace.ts';
import { writeToUs } from './write-to-us.ts';

/** Where the card leads: back to the draft, the people behind the count, the postal address and the top-up. */
export interface CardGo {
  onBack: () => void;
  onPeople: () => void;
  onAsk: () => void;
  onPostal: () => void;
  onTopUp: () => void;
  /** "See results" on a sent update (C-016). */
  onResults: () => void;
  /** "See why" while sending is paused: the results of the update whose numbers paused it (C-016). */
  onPaused: (updateId: string) => void;
}

/**
 * The update's card (`/flows/send/[id]/card`): the email as it will arrive, who it reaches, when, each check the
 * gate runs with what it found and how to fix it, and the most it can cost against the balance (C-014: a look).
 * "Send tomorrow" and "Send now" approve it (C-015): its money is held whole and each person gets it at their own
 * time, once. Undo, until it goes, stops everyone it has not reached and gives the money back; Edit is Undo and
 * then back to the draft. Held whole for the balance, "Send it now" is the one tap after a top-up. What the
 * server says is what the card shows: where it stands comes from `flows`, never guessed here.
 */
export function useUpdateCard(id: string, go: CardGo): UpdateCardViewProps {
  const t = useT();
  const { locale } = useLocale();
  const { api } = useShell();
  const read = useRoute(api, getUpdate, { params: { id } });
  const card = useRoute(api, getUpdateCard, { params: { id } });
  const lines = useRoute(api, listLines, { query: { limit: 100 } });
  const topics = useRoute(api, getTopics, {});
  const look = useRoute(api, getLook, {});
  const balance = useBalance().data?.balanceCents;
  const { isOwner } = useWorkspace();
  const owner = useOwner();
  // Whatever she does changes the update, its card, the list and the balance (a hold, or one given back).
  const stale = [getUpdate.path, getUpdateCard.path, listUpdates.path, getBalance.path];
  const approve = useAction(api, sendUpdate, stale);
  const takeBack = useAction(api, undoUpdate, stale);
  const letGo = useAction(api, releaseUpdate, stale);
  const view = read.data;
  const busy = approve.isPending || takeBack.isPending || letGo.isPending;
  const failed =
    read.isError ||
    card.isError ||
    lines.isError ||
    approve.isError ||
    takeBack.isError ||
    letGo.isError;
  const none = { params: { id }, body: {} };
  const base: UpdateCardViewProps = {
    subject: view?.update.subject ?? '',
    draft: view?.update.body ?? '',
    people: '',
    time: '',
    cost: '',
    checks: [],
    delivery: view?.update.status ?? 'draft',
    now: view?.update.when === 'now',
    load: loadOf(read.isPending || card.isPending, failed),
    onBack: go.onBack,
    onRetry: () => {
      approve.reset();
      takeBack.reset();
      letGo.reset();
      void read.refetch();
      void card.refetch();
      void lines.refetch();
    },
    onLater: () => busy || approve.mutate(none),
    onNow: () => busy || approve.mutate(none),
    onUndo: () => busy || takeBack.mutate(none),
    onRelease: () => busy || letGo.mutate(none),
    onResults: go.onResults,
    // Only the Owner adds money (C-125): anyone else is told who does, not offered it (C-126).
    ...(isOwner ? { onTopUp: go.onTopUp } : owner ? { topUpBy: owner.first } : {}),
    onAsk: go.onAsk,
    // Edit takes it back first (nothing goes between), then it is the draft again.
    onEdit: () => (busy ? undefined : takeBack.mutate(none, { onSuccess: go.onBack })),
    onRecipients: go.onPeople,
    onUnagreed: go.onAsk,
  };
  if (!view || !card.data) return base;
  const fix = {
    onPeople: go.onAsk,
    onEdit: go.onBack,
    onPostal: go.onPostal,
    onRecheck: () => void card.refetch(),
  };
  const inputs = {
    view,
    card: card.data,
    lines: lines.data,
    topics: topics.data,
    look: look.data,
    balance,
  };
  // Sending paused for bounces or spam marks (C-016) stops it as a check of its own, with a way to see why.
  const paused = card.data.paused;
  const pausedFace = paused
    ? {
        paused: true,
        pausedBy: paused.by,
        waits: waitText(t, locale, paused.flows),
        // Reach's team paused it (C-130): Write to us opens a mail; only they lift it, so there is no "see why".
        onPaused: () =>
          paused.by === 'reach' ? writeToUs(paused.support) : go.onPaused(paused.updateId),
      }
    : {};
  return { ...base, ...cardFace(t, locale, inputs, fix), ...pausedFace };
}
