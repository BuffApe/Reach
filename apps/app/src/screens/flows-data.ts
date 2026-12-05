import { useShell } from '@buffcore/app-shell';
import type { RouteOutput } from '@buffcore/contracts';
import { useLocale, useT } from '@buffcore/i18n/react';
import { useAction, useRoute } from '@buffcore/sdk/react';
import { getEvents } from 'contacts-extension/contract';
import {
  getFlow,
  getPlaybook,
  listFlows,
  listPlaybooks,
  setFlowState,
  setFlowStops,
  updateFlow,
} from 'flows-extension/contract';
import { sameStart, stepsOf, type Trigger } from 'flows-extension/recipe-page';
import { useState } from 'react';
import { useBalance } from './balance.ts';
import type { FlowRow, FlowState, FlowsViewProps } from './FlowsView.tsx';
import type { FlowViewProps } from './FlowView.tsx';
import { useChoices } from './flow-choices.ts';
import { type RecipeChange, useRecipeEditor } from './flow-editor.ts';
import { eventWords, stepTitle, whenTitle } from './flow-rows.ts';
import { startSource } from './flow-starts.ts';
import {
  businessZone,
  countsWords,
  EVENTS_READ,
  recentEvents,
  STARTING_STOPS,
  type StopRules,
  useStops,
} from './flow-stops.ts';
import { agoWords, emailCost } from './flows-words.ts';
import { emailRate } from './rate.ts';
import { useStripeStarts } from './use-stripe-starts.ts';

type Flow = RouteOutput<typeof getFlow>['flow'];

const paths = [getFlow.path, listFlows.path, getPlaybook.path, listPlaybooks.path];

/** Running, waiting for her (some of its sends are held), or off. */
export const stateOf = (f: Flow): FlowState =>
  f.state !== 'on' ? 'off' : f.counts.held > 0 ? 'waiting' : 'running';

/** The flows screen's data: each flow as a short recipe in one line. */
export function useFlowsList(): Pick<FlowsViewProps, 'rows' | 'load' | 'onRetry'> {
  const t = useT();
  const { locale } = useLocale();
  const { api } = useShell();
  const list = useRoute(api, listFlows, {});
  const choices = useChoices();
  const c = choices.choices;
  const rows: FlowRow[] = (list.data?.items ?? []).map((f) => ({
    id: f.id,
    name: f.name,
    recipe: [
      whenTitle(t, c, f.trigger),
      ...stepsOf(f.steps).map((s) => stepTitle(t, locale, c, s)),
    ].join(' · '),
    state: stateOf(f),
    end: f.counts.sent > 0 ? t('app.flows.sent', { count: f.counts.sent }) : undefined,
  }));
  return {
    rows,
    load:
      list.isPending || choices.isPending
        ? 'loading'
        : list.isError || choices.isError
          ? 'error'
          : 'ready',
    onRetry: () => {
      void list.refetch();
      void choices.refetch();
    },
  };
}

/** What a flow's own steps say about who it goes to: marketing goes to those who agreed, a transactional one to everyone. */
const allTransactional = (steps: readonly { kind: string; settings: unknown }[]) => {
  const sends = steps.filter((s) => s.kind === 'send');
  return (
    sends.length > 0 &&
    sends.every((s) => (s.settings as { transactional?: boolean }).transactional === true)
  );
};

/**
 * One flow (C-068): the recipe she can edit in place (each change is saved at once), whether it is on,
 * who is in it, what it has cost and where its people come from. Everything it says is from what the
 * flow and her product's events say; nothing is guessed.
 */
export function useFlowPage(
  id: string,
): Omit<FlowViewProps, 'onBack' | 'onSource' | 'onPeople'> & { sourcePath?: string } {
  const t = useT();
  const { locale } = useLocale();
  const { api } = useShell();
  const flow = useRoute(api, getFlow, { params: { id } });
  const list = useRoute(api, listFlows, {});
  const choices = useChoices();
  const events = useRoute(api, getEvents, { query: { limit: EVENTS_READ } });
  const balance = useBalance();
  const save = useAction(api, updateFlow, paths);
  const toggle = useAction(api, setFlowState, paths);
  const setStops = useAction(api, setFlowStops, paths);
  const f = flow.data?.flow;
  const c = choices.choices;
  const steps = stepsOf(f?.steps ?? []);
  const trigger: Trigger = f?.trigger ?? { kind: 'manual' };
  const recent = recentEvents(events.data);
  const starts = useStripeStarts();

  const editor = useRecipeEditor({
    steps,
    trigger,
    choices: c,
    save: (change: RecipeChange) => save.mutate({ params: { id }, body: change }),
    events: recent,
    zone: businessZone(events.data, locale),
    stripe: starts,
  });
  // Her waitlist and Stripe say where they come from themselves (C-136).
  const from = startSource(t, trigger, starts.stripe);
  // Her stop rules (C-138), shown as she sets them while the change is on its way.
  const [wished, setWished] = useState<{ id: string; rules: StopRules } | null>(null);
  const rules = (wished?.id === id ? wished.rules : f?.stops) ?? STARTING_STOPS;
  const stops = useStops(rules, recent, (next) => {
    setWished({ id, rules: next });
    setStops.mutate({ params: { id }, body: next });
  });

  const state = f ? stateOf(f) : 'off';
  const on = state !== 'off';
  const counts = f?.counts ?? { inIt: 0, finished: 0, held: 0, sent: 0, replied: 0, stopped: 0 };
  const event = trigger.kind === 'event' ? eventWords(c, trigger.event) : '';
  const received = events.data?.events.filter(
    (e) => !e.test && trigger.kind === 'event' && e.name === trigger.event,
  );
  // Your product's events are connected once it has a key; a flow it starts is useless without one.
  const connected = trigger.kind !== 'event' || Boolean(events.data?.source);
  const last = received?.[0]?.at;
  const source =
    trigger.kind === 'event'
      ? !connected
        ? t('app.flows.source.notConnected', { event })
        : last
          ? t('app.flows.source.event', { event, when: agoWords(locale, last) })
          : t('app.flows.source.eventNone', { event })
      : t(`app.flows.source.${trigger.kind}`);
  const duplicate = (list.data?.items ?? []).find(
    (other) => other.id !== id && other.state === 'on' && sameStart(other.trigger, trigger),
  );
  const failed =
    [flow, choices, events, list].some((q) => q.isError) ||
    save.isError ||
    toggle.isError ||
    setStops.isError;
  const pending = [flow, choices, list].some((q) => q.isPending);

  return {
    name: f?.name ?? '',
    state,
    managed: f?.managed,
    summary: t('app.flows.lead', {
      who: t(`app.flows.entry.${trigger.kind}`, { event }),
      rate: emailRate(locale),
    }),
    ...(from ?? { source, connected }),
    exit: t('app.flows.exit.last'),
    counts: countsWords(t, counts),
    cost: t('app.flows.cost.body', {
      rate: emailRate(locale),
      balance: balance.text,
      sent: counts.sent,
      spent: emailCost(locale, counts.sent),
    }),
    offNote: t('app.flows.offNote', { now: counts.inIt }),
    duplicate: !on && duplicate ? duplicate.name : undefined,
    audience: {
      rule: allTransactional(steps)
        ? t('app.flows.audience.all')
        : t('app.flows.audience.topic', { topic: t('app.flows.audience.updates') }),
      counts: t('app.flows.audience.allCounts', { sent: counts.sent }),
      skipped: [],
    },
    hold: counts.held > 0 ? t('app.flows.hold.runs', { count: counts.held }) : undefined,
    steps: editor.rows,
    stops,
    editing: editor.open || undefined,
    removed: editor.removed ? stepTitle(t, locale, c, editor.removed) : undefined,
    edited: editor.edited,
    // Changed since it was last turned on (C-135): it runs with what it may do once turned on again.
    turnOnAgain: f?.activation?.changedSince ?? false,
    load: pending ? 'loading' : failed ? 'error' : 'ready',
    onRetry: () => {
      if (save.isError) save.reset();
      if (toggle.isError) toggle.reset();
      if (setStops.isError) setStops.reset();
      setWished(null);
      void flow.refetch();
      void choices.refetch();
      void events.refetch();
      void list.refetch();
    },
    onToggle: () => {
      if (toggle.isPending) return;
      toggle.mutate({ params: { id }, body: { state: on ? 'paused' : 'on' } });
    },
    onStep: editor.onStep,
    onCloseStep: editor.onCloseStep,
    onPreview: () => {},
    onMove: editor.onMove,
    onRemove: editor.onRemove,
    onChoose: editor.onChoose,
    onUndo: editor.onUndo,
    onDismissRemoved: editor.onDismissRemoved,
    onAdd: editor.onAdd,
    add: editor.add,
  };
}
