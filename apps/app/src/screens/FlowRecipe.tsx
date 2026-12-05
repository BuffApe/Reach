import { useT } from '@buffcore/i18n/react';
import { Button, type Option, Text } from '@buffcore/ui';
import type { ReactNode } from 'react';
import { ChoiceChips, ChoiceRows } from '../../../../design/components/ChoiceRows.tsx';
import { Recipe, type RecipeStep } from '../../../../design/components/Recipe.tsx';
import { type FlowAddStep, FlowAddStepSheet } from './FlowAddStep.tsx';
import { FlowStart, type FlowStartSetting } from './FlowStart.tsx';
import { FlowWait, type FlowWaitSetting } from './FlowWait.tsx';
import { waitProblem } from './flow-timing.ts';
import { recipeWords } from './recipe-words.ts';

export type { AddKind, FlowAddStep } from './FlowAddStep.tsx';
export type { FlowStartGroup, FlowStartSetting } from './FlowStart.tsx';
export type { FlowWaitSetting } from './FlowWait.tsx';

/** One setting in a step's sheet: which template, from which line, how long, who, how, which email. */
export interface FlowStepSetting {
  id: string;
  label: string;
  options: readonly Option[];
  selected: string;
  onSelect: (id: string) => void;
  /** A pick-one whose words explain it (what a decide step checks): rows, not chips. */
  rows?: boolean;
  /**
   * More of the same choice, as rows under a quiet head of their own (C-135: the emails Reach
   * wrote, after her templates); one row of either is chosen.
   */
  more?: { label: string; options: readonly Option[] };
}

/** A flow's step as the recipe draws it, with what its sheet offers. */
export interface FlowStepRow extends RecipeStep {
  settings: readonly FlowStepSetting[];
  /** A wait step's own sheet (C-138): a while, until a time their time, or until they do something. */
  wait?: FlowWaitSetting;
  /** What starts it (C-136): the first step's sheet picks it, each start saying where it comes from. */
  start?: FlowStartSetting;
  /** A send step can be previewed, from its sheet. */
  canPreview?: boolean;
}

export interface FlowRecipeProps {
  steps: readonly FlowStepRow[];
  /** The step whose sheet is open. */
  editing?: string;
  edited?: boolean;
  /** It is on: the recipe only reads. */
  locked?: boolean;
  /** In a desk pane: steps between hairlines, not a card inside the pane. */
  flat?: boolean;
  onStep: (id: string) => void;
  onCloseStep: () => void;
  onPreview?: (id: string) => void;
  onMove: (id: string, delta: -1 | 1) => void;
  onRemove: (id: string) => void;
  /** Add a step: opens `add`'s sheet when given, else adds a step that tells her. */
  onAdd: () => void;
  /** Add a step's sheet (C-144): a wait, a decide, or a step that tells her. */
  add?: FlowAddStep;
  /** A decide step's pick in its row (C-138: end here, or go on). */
  onChoose?: (id: string, option: string) => void;
  /** One line under what starts it: the stop rules summed up (C-138). */
  underStart?: ReactNode;
}

/**
 * One setting: content as chips in ink (SEND-06), or rows where its words explain it; the Send
 * step's email is rows, her templates then the emails Reach wrote under their own quiet head.
 */
function Setting({ x }: { x: FlowStepSetting }) {
  return (
    <>
      <Text variant="label">{x.label}</Text>
      {x.rows ? (
        <ChoiceRows
          label={x.label}
          options={x.options}
          selected={x.selected}
          onSelect={x.onSelect}
        />
      ) : (
        <ChoiceChips
          label={x.label}
          options={x.options}
          selected={x.selected}
          onSelect={x.onSelect}
        />
      )}
      {x.more ? (
        <>
          <Text variant="label" color="text-muted">
            {x.more.label}
          </Text>
          <ChoiceRows
            label={x.more.label}
            options={x.more.options}
            selected={x.selected}
            onSelect={x.onSelect}
          />
        </>
      ) : null}
    </>
  );
}

/** The open step's settings in its sheet, and its preview. */
function Settings({ p }: { p: FlowRecipeProps }) {
  const t = useT();
  const step = p.steps.find((s) => s.id === p.editing);
  if (!step) return null;
  const preview = step.canPreview ? p.onPreview : undefined;
  return (
    <>
      {step.start ? <FlowStart s={step.start} /> : null}
      {step.wait ? <FlowWait w={step.wait} /> : null}
      {step.settings.map((x) => (
        <Setting key={x.id} x={x} />
      ))}
      {preview ? (
        <Button variant="secondary" onPress={() => preview(step.id)}>
          {t('app.flows.step.preview')}
        </Button>
      ) : null}
    </>
  );
}

/**
 * A flow's steps on the design system's `Recipe` (SEND-03), the same on `/flows/new` and
 * `/flows/[id]`: one card of steps, one pencil each, which opens the step's sheet with its own
 * settings, Move up, Move down and Remove. Each setting is kept as it is chosen, so the sheet's
 * foot says Done; a wait that can't be kept yet holds Done until it can. Once the flow is on, it
 * only reads. Under what starts it, one line can say when it stops. Add a step offers a wait, a
 * decide or a step that tells her (C-144).
 */
export function FlowRecipe(p: FlowRecipeProps) {
  const t = useT();
  const open = p.steps.find((s) => s.id === p.editing);
  // Only a step with something of its own to change draws it in its sheet.
  const settings =
    open &&
    (open.settings.length > 0 || open.start || open.wait || (open.canPreview && p.onPreview));
  return (
    <>
      <Recipe
        steps={p.steps}
        words={{ ...recipeWords(t), save: t('app.flows.step.done') }}
        edited={p.edited}
        locked={p.locked}
        flat={p.flat}
        onChoose={p.onChoose}
        onAdd={p.onAdd}
        onEdit={p.onStep}
        onMove={p.onMove}
        onRemove={p.onRemove}
        editing={p.editing}
        editSettings={settings ? <Settings p={p} /> : undefined}
        onSave={p.onCloseStep}
        saveDisabled={Boolean(open?.wait && waitProblem(open.wait.timing))}
        onCloseEdit={p.onCloseStep}
        underStart={p.underStart}
      />
      {p.add ? <FlowAddStepSheet add={p.add} /> : null}
    </>
  );
}
