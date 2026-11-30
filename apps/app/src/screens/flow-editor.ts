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
} from 'flows-extension/recipe-page';
import { useState } from 'react';
import type { FlowStepRow } from './FlowView.tsx';
import { type Choices, type SettingKey, stepRows } from './flow-rows.ts';

/** What changes when she edits a recipe: the whole list of steps, or what starts it. */
export interface RecipeChange {
  steps?: Step[];
  trigger?: Trigger;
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
}) {
  const t = useT();
  const { locale } = useLocale();
  const [open, setOpen] = useState('');
  const [removed, setRemoved] = useState<{ step: Step; index: number } | null>(null);
  const [edited, setEdited] = useState(false);
  const save = (change: RecipeChange) => {
    setEdited(true);
    p.save(change);
  };

  const onSet = (row: string, key: SettingKey, value: string) => {
    if (row === WHEN) {
      if (key === 'start') save({ trigger: triggerFor(value) });
      return;
    }
    const at = rowIndex(row);
    const step = p.steps[at];
    if (!step) return;
    const message = p.choices.messages.find((m) => m.id === value);
    const next =
      key === 'message' && message
        ? withMessage(step, message)
        : key === 'wait'
          ? waitOf(value as RecipeWait)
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
  });

  return {
    rows,
    open,
    edited,
    removed: removed ? removed.step : undefined,
    onStep: (id: string) => setOpen(id),
    onCloseStep: () => setOpen(''),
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
    onAdd: () => {
      // A step to tell the team, which she then words in the flow's own settings; it comes last.
      const added: Step = { kind: 'alert', settings: { text: t('app.flows.row.added') } };
      save({ steps: [...p.steps, added] });
    },
  };
}
