import { useT } from '@buffcore/i18n/react';
import { Sheet } from '@buffcore/ui';
import { ChoiceRows } from '../../../../design/components/ChoiceRows.tsx';

/** What Add a step adds (C-144): a wait, a decide, or a step that tells her or the team. */
export const ADD_KINDS = ['wait', 'decide', 'tell'] as const;
export type AddKind = (typeof ADD_KINDS)[number];

/** Add a step's sheet: whether it is open, what she picks, and closing it with nothing added. */
export interface FlowAddStep {
  open: boolean;
  onPick: (kind: AddKind) => void;
  onClose: () => void;
}

const ICON = { wait: 'clock', decide: 'filter', tell: 'bell' } as const;

/**
 * Add a step (C-144): a wait, a decide, or a step that tells her, as rows that go somewhere:
 * picking one adds it at the end of the recipe and opens its own sheet, where she sets it. A
 * bottom sheet in thumb reach on a phone, a dialog on a computer.
 */
export function FlowAddStepSheet({ add }: { add: FlowAddStep }) {
  const t = useT();
  const title = t('design.recipe.add');
  return (
    <Sheet
      open={add.open}
      title={title}
      onClose={add.onClose}
      closeLabel={t('app.close')}
      placement="auto"
    >
      <ChoiceRows
        label={title}
        tap="go"
        options={ADD_KINDS.map((kind) => ({
          id: kind,
          label: t(`app.flows.add.${kind}`),
          sub: t(`app.flows.add.${kind}.sub`),
          icon: ICON[kind],
        }))}
        onSelect={(id) => add.onPick(id as AddKind)}
      />
    </Sheet>
  );
}
