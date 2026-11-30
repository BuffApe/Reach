import { useT } from '@buffcore/i18n/react';
import { Button, type Option, Text } from '@buffcore/ui';
import { Fragment } from 'react';
import { ChoiceChips } from '../../../../design/components/ChoiceRows.tsx';
import { Recipe, type RecipeStep } from '../../../../design/components/Recipe.tsx';
import { recipeWords } from './recipe-words.ts';

/** One setting in a step's sheet: which template, from which line, how long, who, how, which email. */
export interface FlowStepSetting {
  id: string;
  label: string;
  options: readonly Option[];
  selected: string;
  onSelect: (id: string) => void;
}

/** A flow's step as the recipe draws it, with what its sheet offers. */
export interface FlowStepRow extends RecipeStep {
  settings: readonly FlowStepSetting[];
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
  onAdd: () => void;
}

/** The open step's settings in its sheet: content, so chips in ink (SEND-06), and its preview. */
function Settings({ p }: { p: FlowRecipeProps }) {
  const t = useT();
  const step = p.steps.find((s) => s.id === p.editing);
  if (!step) return null;
  const preview = step.canPreview ? p.onPreview : undefined;
  return (
    <>
      {step.settings.map((x) => (
        <Fragment key={x.id}>
          <Text variant="label">{x.label}</Text>
          <ChoiceChips
            label={x.label}
            options={x.options}
            selected={x.selected}
            onSelect={x.onSelect}
          />
        </Fragment>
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
 * foot says Done. Once the flow is on, it only reads.
 */
export function FlowRecipe(p: FlowRecipeProps) {
  const t = useT();
  const open = p.steps.find((s) => s.id === p.editing);
  // Only a step with something of its own to change draws it in its sheet.
  const settings = open && (open.settings.length > 0 || (open.canPreview && p.onPreview));
  return (
    <Recipe
      steps={p.steps}
      words={{ ...recipeWords(t), save: t('app.flows.step.done') }}
      edited={p.edited}
      locked={p.locked}
      flat={p.flat}
      onAdd={p.onAdd}
      onEdit={p.onStep}
      onMove={p.onMove}
      onRemove={p.onRemove}
      editing={p.editing}
      editSettings={settings ? <Settings p={p} /> : undefined}
      onSave={p.onCloseStep}
      onCloseEdit={p.onCloseStep}
    />
  );
}
