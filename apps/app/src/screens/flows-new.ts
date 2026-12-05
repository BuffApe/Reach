import { useShell } from '@buffcore/app-shell';
import { useLocale, useT } from '@buffcore/i18n/react';
import { useAction, useRoute } from '@buffcore/sdk/react';
import { getEvents } from 'contacts-extension/contract';
import {
  createFlow,
  getFlow,
  listFlows,
  makeRecipe,
  type Starter,
  setFlowState,
} from 'flows-extension/contract';
import { type Step, sameStart, stepsOf, type Trigger } from 'flows-extension/recipe-page';
import { useState } from 'react';
import type { FlowNewViewProps } from './FlowNewView.tsx';
import { useChoices } from './flow-choices.ts';
import { useRecipeEditor } from './flow-editor.ts';
import { stepTitle } from './flow-rows.ts';
import {
  businessZone,
  EVENTS_READ,
  recentEvents,
  STARTING_STOPS,
  type StopRules,
  useStops,
} from './flow-stops.ts';
import { useStripeStarts } from './use-stripe-starts.ts';

const paths = [getFlow.path, listFlows.path];

/** A recipe being made: from a starting point or a sentence, shown back, and nothing made until she confirms. */
interface Draft {
  name: string;
  trigger: Trigger;
  steps: Step[];
}

/**
 * A new flow (C-068): from a starting point, or from her sentence read by the AI, which picks only from
 * the fixed choices. The recipe is shown back to edit; nothing exists until she confirms, and a flow
 * made is off until she turns it on.
 */
export function useNewFlow(opened: (id: string) => void): Omit<FlowNewViewProps, 'onBack'> {
  const t = useT();
  const { locale } = useLocale();
  const { api } = useShell();
  const choices = useChoices();
  const list = useRoute(api, listFlows, {});
  const make = useAction(api, makeRecipe, []);
  const create = useAction(api, createFlow, paths);
  const stop = useAction(api, setFlowState, paths);
  const [sentence, setSentence] = useState('');
  const [origin, setOrigin] = useState<FlowNewViewProps['origin']>('none');
  const [template, setTemplate] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [stopped, setStopped] = useState('');
  const c = choices.choices;
  // Her product's last events and her zone for the wait's sheet, and the stop rules she sets before
  // it is made, which it keeps (C-138).
  const events = useRoute(api, getEvents, { query: { limit: EVENTS_READ } });
  const recent = recentEvents(events.data);
  const [rules, setRules] = useState<StopRules>(STARTING_STOPS);
  const stops = useStops(rules, recent, setRules);

  const shown = (
    recipe: { name: string; trigger: Trigger; steps: readonly unknown[] } | null,
    from: FlowNewViewProps['origin'],
    id: string | null,
  ) => {
    // Only what a flow is made of: the answer's other words (whether it was understood) stay behind.
    setDraft(
      recipe
        ? {
            name: recipe.name,
            trigger: recipe.trigger,
            steps: stepsOf(recipe.steps as { kind: string; settings: unknown }[]),
          }
        : null,
    );
    setOrigin(from);
    setTemplate(id);
    setStopped('');
  };

  const editor = useRecipeEditor({
    steps: draft?.steps ?? [],
    trigger: draft?.trigger ?? { kind: 'manual' },
    choices: c,
    save: (change) => {
      const base: Draft = draft ?? {
        name: t('app.flows.blankName'),
        trigger: { kind: 'manual' },
        steps: [],
      };
      setDraft({ ...base, ...change });
    },
    events: recent,
    zone: businessZone(events.data, locale),
    stripe: useStripeStarts(),
  });

  const duplicate = draft
    ? (list.data?.items ?? []).find(
        (f) => sameStart(f.trigger, draft.trigger) && (f.state === 'on' || f.id === stopped),
      )
    : undefined;
  const failed = [choices, list].some((q) => q.isError) || make.isError || create.isError;

  return {
    templates: (choices.data?.starters ?? []).map((s) => ({
      id: s.id,
      label: s.name,
      preview: s.preview,
    })),
    selected: template,
    sentence,
    origin,
    steps: draft ? editor.rows : [],
    stops: draft ? stops : undefined,
    editing: editor.open || undefined,
    duplicate: duplicate
      ? {
          name: duplicate.name,
          // Turned off from here, even before the list has answered again.
          off: duplicate.state !== 'on' || duplicate.id === stopped,
          now: duplicate.counts.inIt,
        }
      : undefined,
    onDuplicateOff: () => {
      if (!duplicate) return;
      stop.mutate(
        { params: { id: duplicate.id }, body: { state: 'paused' } },
        { onSuccess: () => setStopped(duplicate.id) },
      );
    },
    removed: editor.removed ? stepTitle(t, locale, c, editor.removed) : undefined,
    load:
      choices.isPending || list.isPending || make.isPending
        ? 'loading'
        : failed
          ? 'error'
          : 'ready',
    onRetry: () => {
      if (make.isError) make.reset();
      if (create.isError) create.reset();
      void choices.refetch();
      void list.refetch();
    },
    onSelect: (id) => {
      if (!id) return shown(null, 'none', null);
      make.mutate(
        { body: { starter: id as Starter } },
        { onSuccess: (r) => shown(r, 'template', id) },
      );
    },
    onSentence: setSentence,
    onMake: () => {
      if (!sentence.trim()) return;
      make.mutate(
        { body: { sentence } },
        {
          onSuccess: (r) =>
            r.understood ? shown(r, 'sentence', null) : shown(null, 'cannot', null),
        },
      );
    },
    onStep: editor.onStep,
    onCloseStep: editor.onCloseStep,
    onMove: editor.onMove,
    onRemove: editor.onRemove,
    onChoose: editor.onChoose,
    onUndo: editor.onUndo,
    onDismissRemoved: editor.onDismissRemoved,
    onAdd: editor.onAdd,
    add: editor.add,
    onConfirm: () => {
      if (!draft || draft.steps.length === 0 || create.isPending) return;
      create.mutate({ body: { ...draft, stops: rules } }, { onSuccess: (r) => opened(r.flow.id) });
    },
  };
}
