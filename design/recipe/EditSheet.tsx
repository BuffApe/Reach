import { Button, focusRing, Icon, Sheet, Text, TextField } from '@buffcore/ui';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { KeyboardSafeSheet } from '../components/KeyboardSafe.tsx';
import { WritingField } from '../components/WritingField.tsx';
import type { RecipeStep, RecipeWords } from './types.ts';

export interface EditSheetProps {
  steps: readonly RecipeStep[];
  words: RecipeWords;
  /** The step being edited; none closes the sheet. */
  editing?: string;
  /** Its words: shown only when they can change (`onEditValue`). */
  editValue?: string;
  onEditValue?: (value: string) => void;
  /** A send step's whole email: shown only when it can change (`onEditBody`). */
  editBody?: string;
  onEditBody?: (value: string) => void;
  /** What else the step's sheet offers, under its words (a flow's template, line or wait). */
  settings?: ReactNode;
  onMove: (id: string, delta: -1 | 1) => void;
  /** Closes the sheet; the page says what went in a toast with Undo (`RemovedToast`). */
  onRemove: (id: string) => void;
  /** Save, in the sheet's foot; leave out when each change is kept as it is made. */
  onSave?: () => void;
  /** Save waits until what the sheet holds can be kept; the sheet says why. */
  saveDisabled?: boolean;
  onClose?: () => void;
}

interface Press {
  pressed: boolean;
  focused?: boolean;
}

/** Remove, alone at the end: its glyph and word in `error-ink`, never Move's look beside it. */
function Remove({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={(s: Press) => [styles.remove(s.pressed), styles.focus(s.focused)]}
    >
      <Icon name="trash-2" size="sm" color="error-ink" />
      <Text weight="semibold" color="error-ink">
        {label}
      </Text>
    </Pressable>
  );
}

/**
 * A step's sheet (SEND-04): its words, a send step's whole email, what else it offers, then Move up
 * and Move down at the start and Remove alone at the end, in `error-ink`. Remove closes the sheet,
 * and the page's toast can put the step back. What starts it stays first: it neither moves nor goes.
 * The email is a `WritingField` showing every line, held above the keyboard as the other sheets
 * she writes in (`KeyboardSafeSheet`, C-134): it scrolls inside the sheet, Save under it.
 */
export function EditSheet(p: EditSheetProps) {
  const i = p.steps.findIndex((s) => s.id === p.editing);
  const step = p.steps[i];
  const fixed = step?.kind === 'when';
  const up = i > 0 && p.steps[i - 1]?.kind !== 'when';
  const down = i < p.steps.length - 1;
  const w = p.words;
  const fields = Boolean(p.onEditValue) || (step?.body !== undefined && Boolean(p.onEditBody));
  return (
    <Sheet
      open={Boolean(step)}
      title={w.editTitle}
      onClose={p.onClose ?? (() => {})}
      closeLabel={w.close}
      placement="auto"
    >
      {/* Taller than the screen (a Send step's list of emails, C-135, or a long email as she
          writes), it scrolls inside the sheet, so its title and Done stay in view. */}
      <KeyboardSafeSheet
        action={
          p.onSave ? (
            <Button size="lg" disabled={p.saveDisabled} onPress={p.onSave}>
              {w.save}
            </Button>
          ) : undefined
        }
      >
        {p.onEditValue ? (
          <TextField
            label={w.stepLabel}
            value={p.editValue ?? step?.title ?? ''}
            onChange={p.onEditValue}
          />
        ) : fixed && p.settings ? null : (
          // What starts a flow is picked in its settings (C-136), whose chosen row already names
          // it: its title over them would read as their first group's head.
          <Text weight="semibold" color="text-strong">
            {step?.sheetTitle ?? step?.title ?? ''}
          </Text>
        )}
        {step?.body !== undefined && p.onEditBody ? (
          <WritingField
            label={w.bodyLabel}
            value={p.editBody ?? step.body}
            onChange={p.onEditBody}
            maxLines={Number.POSITIVE_INFINITY}
          />
        ) : null}
        {p.settings}
        {fixed && !fields && !p.settings && w.fixed ? (
          <Text variant="body-sm" color="text-muted">
            {w.fixed}
          </Text>
        ) : null}
        {step && !fixed ? (
          <View style={styles.moves}>
            <View style={styles.group}>
              <Button
                variant="ghost"
                size="lg"
                icon="chevron-up"
                disabled={!up}
                onPress={() => p.onMove(step.id, -1)}
              >
                {w.moveUp}
              </Button>
              <Button
                variant="ghost"
                size="lg"
                icon="chevron-down"
                disabled={!down}
                onPress={() => p.onMove(step.id, 1)}
              >
                {w.moveDown}
              </Button>
            </View>
            <Remove label={w.remove} onPress={() => p.onRemove(step.id)} />
          </View>
        ) : null}
      </KeyboardSafeSheet>
    </Sheet>
  );
}

const styles = StyleSheet.create((theme) => ({
  /** The moves at the start, Remove at the end; on a narrow sheet Remove keeps the end edge. */
  moves: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: theme.space['space-4'],
  },
  /** Never wider than the sheet: a long language wraps the moves, never clips them. */
  group: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    flexShrink: 1,
    maxWidth: '100%',
    gap: theme.space['space-1'],
  },
  remove: (pressed: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space['space-2'],
    marginStart: 'auto',
    minHeight: theme.size.target,
    paddingHorizontal: theme.space['space-3'],
    borderRadius: theme.radius['radius-control'],
    backgroundColor: pressed ? theme.color['surface-pressed'] : 'transparent',
  }),
  focus: (focused?: boolean) => focusRing(theme, focused),
}));
