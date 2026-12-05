import { Banner, Button, Chip } from '@buffcore/ui';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { EditSheet } from '../recipe/EditSheet.tsx';
import { SentenceBox } from '../recipe/SentenceBox.tsx';
import { Step } from '../recipe/Step.tsx';
import type { RecipeStep, RecipeWords, SentenceBoxProps } from '../recipe/types.ts';
import { EmptyState } from './EmptyState.tsx';

export { RemovedToast, type RemovedToastProps } from '../recipe/Removed.tsx';
export type {
  RecipeOption,
  RecipeStep,
  RecipeWords,
  SentenceBoxProps,
  StepKind,
} from '../recipe/types.ts';

export interface RecipeProps {
  steps: readonly RecipeStep[];
  words: RecipeWords;
  /** The sentence box above the steps; leave out to show only the steps. */
  sentence?: SentenceBoxProps;
  /** The steps were made from a sentence and wait for "Looks right". */
  fromSentence?: boolean;
  onConfirm?: () => void;
  /** The owner changed the steps by hand. */
  edited?: boolean;
  /** The steps can't change now (the flow is on): read only, with no pencil and no Add a step. */
  locked?: boolean;
  fixed?: boolean;
  onRead?: (id: string) => void;
  /** In a desk pane, which is already a card: the rows run between hairlines, never a card. */
  flat?: boolean;
  onAdd: () => void;
  onEdit: (id: string) => void;
  onMove: (id: string, delta: -1 | 1) => void;
  onRemove: (id: string) => void;
  /** A decide step's pick; leave out when no step offers one. */
  onChoose?: (id: string, option: string) => void;
  /**
   * The step being edited, in a sheet: its words (when `onEditValue` is given), a send step's whole
   * email (when `onEditBody` is), and what else it offers (`editSettings`).
   */
  editing?: string;
  editValue?: string;
  onEditValue?: (value: string) => void;
  editBody?: string;
  onEditBody?: (value: string) => void;
  /** A flow's step settings (template, line, wait), drawn in its sheet under its words. */
  editSettings?: ReactNode;
  /** Save in the sheet's foot; leave out when each change is kept as it is made. */
  onSave?: () => void;
  /** Save waits: what the sheet holds can't be kept yet (a wait past a year), and it says why. */
  saveDisabled?: boolean;
  onCloseEdit?: () => void;
  /**
   * One line under what starts it, inside its row: a flow's stop rules, summed up, leading to where
   * they change (C-138: "Stops when they reply or pay").
   */
  underStart?: ReactNode;
}

/**
 * A flow as a short recipe, never a canvas: when it starts, what it decides, what it does, as rows
 * in one card. Each step has one pencil, which opens its sheet; a sentence is turned into steps the
 * owner confirms. Once the flow is on, the recipe only reads.
 */
export function Recipe(p: RecipeProps) {
  const blocked = p.steps.some((s) => s.problem);
  return (
    <View style={styles.box}>
      {p.sentence ? <SentenceBox {...p.sentence} /> : null}
      {p.steps.length === 0 ? (
        <EmptyState icon="list-checks" title={p.words.emptyTitle} body={p.words.emptyBody} />
      ) : (
        <>
          {p.fromSentence ? <Banner tone="info" title={p.words.fromSentence} /> : null}
          {p.edited ? (
            <View style={styles.row}>
              <Chip tone="neutral" icon="pencil" size="sm">
                {p.words.edited}
              </Chip>
            </View>
          ) : null}
          <View style={p.flat ? styles.flat : styles.card}>
            {p.steps.map((s, i) => (
              <Step
                key={s.id}
                step={s}
                first={i === 0}
                words={p.words}
                locked={p.locked}
                fixed={p.fixed}
                onRead={s.body !== undefined && p.onRead ? () => p.onRead?.(s.id) : undefined}
                onEdit={() => p.onEdit(s.id)}
                onChoose={(option) => p.onChoose?.(s.id, option)}
              >
                {i === 0 && s.kind === 'when' ? p.underStart : null}
              </Step>
            ))}
          </View>
          {p.locked || p.fixed ? null : (
            <View style={styles.row}>
              <Button variant="ghost" size="lg" icon="plus" onPress={p.onAdd}>
                {p.words.add}
              </Button>
            </View>
          )}
          {p.fromSentence && p.onConfirm ? (
            <Button size="lg" fullWidth disabled={blocked} onPress={p.onConfirm}>
              {p.words.looksRight}
            </Button>
          ) : null}
        </>
      )}
      <EditSheet
        steps={p.steps}
        words={p.words}
        editing={p.editing}
        editValue={p.editValue}
        onEditValue={p.onEditValue}
        editBody={p.editBody}
        onEditBody={p.onEditBody}
        settings={p.editSettings}
        onMove={p.onMove}
        onRemove={p.onRemove}
        onSave={p.onSave}
        saveDisabled={p.saveDisabled}
        onClose={p.onCloseEdit}
      />
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  box: { gap: theme.space['space-3'] },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.space['space-2'] },
  /** Card's white card on the canvas (no drawn border), its rows edge to edge. */
  card: {
    overflow: 'hidden',
    borderRadius: theme.radius['radius-panel'],
    backgroundColor: theme.color['surface-panel'],
    boxShadow: theme.shadow['shadow-panel'],
  },
  flat: {
    borderTopWidth: theme.border['border-width-hairline'],
    borderBottomWidth: theme.border['border-width-hairline'],
    borderColor: theme.color['border-hairline'],
  },
}));
