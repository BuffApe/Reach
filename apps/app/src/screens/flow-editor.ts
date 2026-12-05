import { useLocale, useT } from '@buffcore/i18n/react';
import type { RecipeWait } from 'flows-extension/contract';
import {
  moved,
  restored,
  rowId,
  rowIndex,
  type Step,
  type Trigger,
  triggerFor,
  WHEN,
  waitOf,
  withMessage,
  without,
  withTemplate,
} from 'flows-extension/recipe-page';
import { useState } from 'react';
import type { AddKind, FlowStepRow } from './FlowView.tsx';
import { type Choices, type SettingKey, stepRows, type TimingInput } from './flow-rows.ts';
import type { StartsInput } from './flow-starts.ts';
import { type WaitTiming, waitProblem } from './flow-timing.ts';
import { guardDecides, stepOfTiming, timingOfStep } from './flow-timing-rows.ts';

/** What changes when she edits a recipe: the whole list of steps, or what starts it. */
export interface RecipeChange {
  steps?: Step[];
  trigger?: Trigger;
}

type Draft = { row: string; timing: WaitTiming } | undefined;

/**
 * Timing you can set (C-138): a change to a wait is kept on its step when it fits, else held as the
 * sheet's draft, so the recipe keeps the last wait that fit and Done waits; a wait for something
 * always names an event (her product's newest, until she picks another). A Decide's End here or Go on,
 * and what it checks.
 */
function useTiming(
  p: { steps: readonly Step[]; events?: readonly string[]; zone?: string },
  draft: Draft,
  setDraft: (next: Draft) => void,
  save: (change: RecipeChange) => void,
) {
  const at = (row: string) => {
    const index = rowIndex(row);
    return { index, step: p.steps[index] };
  };
  const put = (index: number, next: Step) =>
    save({ steps: p.steps.map((s, i) => (i === index ? next : s)) });
  const input: TimingInput = {
    sheet: { events: p.events ?? [], zone: p.zone ?? '' },
    draft,
    onWait: (row, patch) => {
      const { index, step } = at(row);
      const from = draft?.row === row ? draft.timing : step && timingOfStep(step);
      if (!from) return;
      const next = { ...from, ...patch };
      if (next.kind === 'event' && !next.event) next.event = p.events?.[0] ?? '';
      if (waitProblem(next) || (next.kind === 'event' && !next.event)) {
        setDraft({ row, timing: next });
        return;
      }
      setDraft(undefined);
      put(index, stepOfTiming(next));
    },
    onCheck: (row, check) => {
      const { index, step } = at(row);
      if (step?.kind !== 'decide') return;
      const when = check === 'waited' ? { waited: true as const } : { unopened: true as const };
      put(index, { ...step, settings: { ...step.settings, when } });
    },
  };
  const onChoose = (row: string, option: string) => {
    const { index, step } = at(row);
    if (step?.kind !== 'decide') return;
    put(index, {
      ...step,
      settings: { ...step.settings, ifMatch: option === 'go' ? 'go' : 'end' },
    });
  };
  return { input, onChoose };
}

/**
 * Editing a recipe, the same on a new flow and on one that exists (C-068): which step's sheet is
 * open, a change to a setting, Move up, Move down, Remove (said in a toast whose Undo puts it
 * back) and Add a step. Every change is a new list handed to `save`: a flow is a list of steps,
 * never a canvas.
 */
export function useRecipeEditor(p: {
  steps: readonly Step[];
  trigger: Trigger;
  choices: Choices;
  save: (change: RecipeChange) => void;
  /** Her product's last events, newest first, and the business's zone by name (C-138). */
  events?: readonly string[];
  zone?: string;
  /** The start picker (C-136): Stripe's state and the way to connect it. */
  stripe?: Omit<StartsInput, 'events'>;
}) {
  const t = useT();
  const { locale } = useLocale();
  const [open, setOpen] = useState('');
  const [removed, setRemoved] = useState<{ step: Step; index: number } | null>(null);
  const [edited, setEdited] = useState(false);
  const [draft, setDraft] = useState<{ row: string; timing: WaitTiming } | undefined>();
  const [adding, setAdding] = useState(false);
  const save = (change: RecipeChange) => {
    setEdited(true);
    // A Decide moved away from the wait it checked (or left after a while) checks what it can (C-138).
    p.save(change.steps ? { ...change, steps: guardDecides(change.steps) } : change);
  };
  const timing = useTiming(p, draft, setDraft, save);

  const onSet = (row: string, key: SettingKey, value: string) => {
    if (row === WHEN) {
      if (key === 'start') save({ trigger: triggerFor(value) });
      return;
    }
    const at = rowIndex(row);
    const step = p.steps[at];
    if (!step) return;
    // One of her templates, or one of the emails Reach wrote (C-135).
    const message = p.choices.messages.find((m) => m.id === value);
    const mine = p.choices.templates?.find((x) => x.id === value);
    const next =
      key === 'template' && mine
        ? withTemplate(step, mine)
        : key === 'template' && message
          ? withMessage(step, message)
          : key === 'wait'
            ? waitOf(value as RecipeWait)
            : key === 'line' && step.kind === 'send'
              ? // Sent from (C-144): the address it goes from, over the one its template names.
                { ...step, settings: { ...step.settings, line: value } }
              : step;
    save({ steps: p.steps.map((s, i) => (i === at ? next : s)) });
  };

  const rows: FlowStepRow[] = stepRows({
    t,
    locale,
    choices: p.choices,
    trigger: p.trigger,
    steps: p.steps,
    onSet,
    timing: timing.input,
    ...(p.stripe
      ? {
          starts: {
            ...p.stripe,
            events: [...new Set([...p.choices.events.map((e) => e.id), ...(p.events ?? [])])],
          },
        }
      : {}),
  });

  return {
    rows,
    open,
    edited,
    removed: removed ? removed.step : undefined,
    onStep: (id: string) => setOpen(id),
    onCloseStep: () => {
      // Closing the sheet drops a wait that couldn't be kept; the recipe keeps the last that fit.
      setDraft(undefined);
      setOpen('');
    },
    onChoose: timing.onChoose,
    onMove: (id: string, delta: -1 | 1) => {
      const at = rowIndex(id);
      save({ steps: moved(p.steps, at, delta) });
      setOpen(rowId(at + delta));
    },
    onRemove: (id: string) => {
      const at = rowIndex(id);
      const step = p.steps[at];
      // A flow keeps at least one step.
      if (!step || p.steps.length < 2) return;
      setRemoved({ step, index: at });
      setOpen('');
      save({ steps: without(p.steps, at) });
    },
    onUndo: () => {
      if (!removed) return;
      save({ steps: restored(p.steps, removed.index, removed.step) });
      setRemoved(null);
    },
    onDismissRemoved: () => setRemoved(null),
    // Add a step (C-144): a wait, a Decide or telling the team, each added last with its sheet open.
    onAdd: () => setAdding(true),
    add: {
      open: adding,
      onPick: (kind: AddKind) => {
        setAdding(false);
        save({ steps: [...p.steps, added(kind, t('app.flows.row.added'))] });
        setOpen(rowId(p.steps.length));
      },
      onClose: () => setAdding(false),
    },
  };
}

/**
 * The step Add a step adds (C-144): a wait of a day; a Decide on what they did while waiting, which
 * checks the last email when no wait before it waits for something (`guardDecides`), ending it for
 * whom it matches; or telling the team, which she words in the flow's own settings.
 */
function added(kind: AddKind, words: string): Step {
  if (kind === 'wait') return { kind: 'wait', settings: { minutes: 1440 } };
  if (kind === 'decide') {
    return {
      kind: 'decide',
      settings: { when: { waited: true }, ifMatch: 'end', otherwise: 'go' },
    };
  }
  return { kind: 'alert', settings: { text: words } };
}
