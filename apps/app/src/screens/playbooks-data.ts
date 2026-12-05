import { useShell } from '@buffcore/app-shell';
import type { RouteOutput } from '@buffcore/contracts';
import { useLocale, useT } from '@buffcore/i18n/react';
import { useAction, useRoute } from '@buffcore/sdk/react';
import {
  getFlow,
  getPlaybook,
  listFlows,
  listPlaybooks,
  setPlaybookState,
} from 'flows-extension/contract';
import { useState } from 'react';
import type { RecipeStep } from '../../../../design/components/Recipe.tsx';
import { useBalance } from './balance.ts';
import { chooseNudge, nudgeView, wantsOffer } from './nudge-playbook-data.ts';
import type { PlaybookViewProps } from './PlaybookView.tsx';
import { add, kept, move, remove, restore, reword } from './playbook-editor.ts';
import { usePlaybookStops, withReplyTold } from './playbook-stops.ts';
import { type PlaybooksGo, useListRows } from './playbooks-list-data.ts';
import { emailCost, emailRate, textRate } from './rate.ts';
import { loadOf } from './topics.ts';
import { useStarterDetail } from './use-starters.ts';
import { useOwner, useWorkspace } from './use-workspace.ts';
import { useOnline } from './use-workspaces.ts';
import { signUpOverlap, welcomeView } from './welcome-series-data.ts';

type Playbook = RouteOutput<typeof getPlaybook>['playbook'];

const paths = [getPlaybook.path, listPlaybooks.path, listFlows.path, getFlow.path];

/** The playbook's own words about who, cost and checks, by what it sends and whether it is a starter. */
function words(
  t: ReturnType<typeof useT>,
  locale: string,
  p: Playbook,
  balance: string,
  steps: readonly RecipeStep[],
) {
  const text = p.channel === 'text';
  const starter = p.state === 'starter';
  const rate = text ? textRate(locale) : emailRate(locale);
  // A choice that leaves people out says who it reaches then.
  const picked = steps.map((one) => (one.chosen ? p.reachBy[one.chosen] : undefined)).find(Boolean);
  const reach = picked ?? p.reach;
  const body = t('app.playbook.costBody', { rate, balance });
  return {
    reach,
    summary: (starter
      ? [reach.short, t(`app.playbook.short.${p.key}`)]
      : [
          reach.short,
          t(`app.playbook.short.${p.channel}`, { rate }),
          t('app.playbook.short.checks'),
        ]
    ).join(' · '),
    cost: starter
      ? t(`app.playbook.cost.${p.key}`)
      : text
        ? t('app.playbook.costText', { rate })
        : p.state === 'ready'
          ? `${body} ${t('app.playbook.looking')}`
          : body,
    gate: t(
      starter
        ? `app.playbook.gate.${p.key}`
        : text
          ? 'app.playbook.gateText'
          : 'app.playbook.gateBody',
    ),
  };
}

/** What it has done since it went on, in a line, and what that cost. */
function numbersOf(t: ReturnType<typeof useT>, locale: string, p: Playbook) {
  if (!p.flow || (p.state !== 'on' && p.state !== 'off')) return undefined;
  const { sent, skipped } = p.counts;
  return sent === 0
    ? { line: t('app.playbook.numbers.none'), spent: t('app.playbook.numbers.free') }
    : {
        line: t('app.playbook.numbers.sent', { sent, skipped }),
        spent: t('app.playbook.numbers.spent', { spent: emailCost(locale, sent) }),
      };
}

/**
 * One playbook (C-033): its recipe as the server writes it for her business, the changes she makes before
 * it is on (kept here until she turns it on, and sent whole), and its switch. Nothing is sent from here:
 * "Turn on" starts the recipe she sees as a flow, and the server sends only through the gate.
 */
export function usePlaybookPage(key: string, go: PlaybooksGo): PlaybookViewProps {
  const t = useT();
  const { locale } = useLocale();
  const { api } = useShell();
  const balance = useBalance();
  const one = useRoute(api, getPlaybook, { params: { key } });
  const toggle = useAction(api, setPlaybookState, paths);
  const desk = useListRows(go, key);
  const starter = useStarterDetail(key, desk.reads, go);
  const online = useOnline();
  const { isOwner } = useWorkspace();
  const owner = useOwner();
  // What she changed before it is on, and the step being edited in its sheet.
  const [mine, setMine] = useState<RecipeStep[] | null>(null);
  const [edit, setEdit] = useState({ id: '', title: '', body: '' });
  const [justOn, setJustOn] = useState(false);
  // The step she just removed and where it was, so the toast's Undo puts it back (SEND-04).
  const [removed, setRemoved] = useState<{ step: RecipeStep; at: number } | null>(null);

  const p = one.data?.playbook;
  const stopping = usePlaybookStops(p);
  const steps: RecipeStep[] = mine ?? (p?.steps as RecipeStep[] | undefined) ?? [];
  const change = (next: RecipeStep[]) => setMine(next);
  const closed = { id: '', title: '', body: '' };
  const w = p ? words(t, locale, p, balance.text, steps) : undefined;
  const status = p?.state ?? 'ready';
  const nudge = p
    ? nudgeView(p, {
        t,
        locale,
        steps,
        balance: balance.data?.balanceCents,
        owner: owner?.first,
        addMoney: isOwner ? go.onAddMoney : undefined,
        seeWhy: go.onSendingReason,
        onTopics: go.onTopics,
        check: () => {
          void one.refetch();
          desk.refetch();
        },
      })
    : {};
  const blockedOffer = Boolean(p?.nudge?.offerNeed && wantsOffer(steps));
  const list = blockedOffer
    ? {
        ...desk.props,
        ready: desk.props.ready.map((row) =>
          row.id === key ? { ...row, need: t('app.playbooks.state.needs.consent') } : row,
        ),
      }
    : desk.props;
  const failed = one.isError || starter.failed || toggle.isError || stopping.failed;
  // The stop rules she set before it had a flow go with Turn on (C-138).
  const unsent = stopping.unsent ? { stops: stopping.unsent } : {};
  const pending = one.isPending || starter.pending;
  const name =
    p?.name ?? desk.props.running.find((row) => row.id === key)?.name ?? t('app.playbooks.title');

  return {
    name,
    starter: starter.starter,
    noRecipe: starter.noRecipe,
    offline: !online,
    line: p?.line ?? '',
    status,
    // A reply both stops it and tells her, said on the step that tells her (C-144).
    steps: withReplyTold({ t, locale }, p, steps, stopping.replyStops),
    ...(stopping.stops ? { stops: stopping.stops } : {}),
    ...(w ? { summary: w.summary } : {}),
    who: w?.reach.who ?? '',
    words: p?.words ?? '',
    cost: w?.cost ?? '',
    gate: w?.gate ?? '',
    ...(justOn ? { next: t('app.playbook.nextBody') } : {}),
    ...(p?.need
      ? {
          need: {
            title: t('app.playbook.need.consent.title'),
            body: t('app.playbook.need.consent.body', { count: p.need.askable }),
            action: t('app.playbook.need.consent.action'),
            onAction: go.onTopics,
          },
        }
      : {}),
    ...(p?.flow ? { offNote: t('app.flows.offNote', { now: p.counts.inIt }) } : {}),
    ...(p ? { numbers: numbersOf(t, locale, p) } : {}),
    ...(p?.overlapLimit !== undefined
      ? {
          series: {
            takeover: signUpOverlap(t, locale, ['welcome', 'onboarding'], 5, p.overlapLimit),
          },
        }
      : {}),
    ...(p?.welcome
      ? welcomeView(p, {
          t,
          locale,
          steps,
          balance: { text: balance.text, cents: balance.data?.balanceCents },
          owner: owner?.first,
          addMoney: isOwner ? go.onAddMoney : undefined,
          connect: go.onEvents,
          openReply: go.onReply,
        })
      : {}),
    ...nudge,
    onNumbers: () => p?.flow && go.onFlow(p.flow),
    edited: mine !== null,
    editing: edit.id || undefined,
    editValue: edit.title,
    editBody: edit.body,
    editSignature: steps.some((step) => step.id === edit.id && step.body !== undefined)
      ? (p?.welcome?.signature ?? undefined)
      : undefined,
    list,
    listLoad: loadOf(!desk.failed && desk.pending, desk.failed),
    load: loadOf(!failed && pending, failed),
    onBack: go.onBack,
    onRetry: () => {
      if (toggle.isError) toggle.reset();
      if (stopping.failed) stopping.retry();
      void one.refetch();
      desk.refetch();
      starter.retry();
    },
    onToggle: () => {
      if (toggle.isPending || status === 'starter' || (nudge.status ?? status) === 'cannot') return;
      const on = status === 'on';
      toggle.mutate(
        {
          params: { key },
          body: on
            ? { state: 'off' }
            : (p?.welcome || p?.nudge) && status === 'off' && mine === null
              ? { state: 'on', ...unsent }
              : { state: 'on', steps: kept(steps), ...unsent },
        },
        {
          onSuccess: () => {
            setMine(null);
            setEdit(closed);
            setJustOn(!on);
          },
        },
      );
    },
    onAdd: () =>
      change(
        add(steps, {
          kind: 'do',
          title: t('app.playbook.tell.title'),
          detail: t('app.playbook.tell.detail'),
        }),
      ),
    onEdit: (id) => {
      const step = steps.find((one) => one.id === id);
      setEdit({ id, title: step?.title ?? '', body: step?.body ?? '' });
    },
    onMove: (id, delta) => change(move(steps, id, delta)),
    onRemove: (id) => {
      const at = steps.findIndex((one) => one.id === id && one.kind !== 'when');
      const step = steps[at];
      change(remove(steps, id));
      setEdit(closed);
      if (step) setRemoved({ step, at });
    },
    removed: removed?.step.title,
    onUndo: () => {
      if (!removed) return;
      change(restore(steps, removed.step, removed.at));
      setRemoved(null);
    },
    onDismissRemoved: () => setRemoved(null),
    onChoose: (id, option) => change(chooseNudge(p?.nudge, steps, id, option)),
    onEditValue: (title) => setEdit({ ...edit, title }),
    onEditBody: (body) => setEdit({ ...edit, body }),
    onSave: () => {
      change(reword(steps, edit.id, edit));
      setEdit(closed);
    },
    onCloseEdit: () => setEdit(closed),
  };
}
