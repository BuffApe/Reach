import { Banner, Button, Chip, IconButton, Text } from '@buffcore/ui';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import type { RecipeStep, RecipeWords } from './types.ts';
import { Words } from './Words.tsx';

export interface StepProps {
  step: RecipeStep;
  /** The first row has no hairline above it. */
  first: boolean;
  words: RecipeWords;
  /** Its steps can't change (it is on): no pencil, and the choice is shown, not offered. */
  locked?: boolean;
  fixed?: boolean;
  onRead?: () => void;
  onEdit: () => void;
  onChoose: (option: string) => void;
  /** One more line under its words: what starts it says when it stops (C-138). */
  children?: ReactNode;
}

/**
 * A decide step's options. The one chosen is drawn as FilterBar's chosen chip: solid ink with an
 * ink check, never the accent; the others are quiet. Each has a 44 px target.
 */
function Options({ step, locked, onChoose }: Pick<StepProps, 'step' | 'locked' | 'onChoose'>) {
  return (
    <View role="radiogroup" accessibilityLabel={step.title} style={styles.options}>
      {(step.options ?? []).map((o) => {
        const chosen = o.id === step.chosen;
        return (
          <Pressable
            key={o.id}
            role="radio"
            aria-checked={chosen}
            accessibilityLabel={o.label}
            disabled={locked}
            onPress={() => onChoose(o.id)}
            style={styles.tap}
          >
            <Chip tone="neutral" solid={chosen} icon={chosen ? 'check' : undefined} size="sm">
              {o.label}
            </Chip>
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * One step of a recipe, as a row: its kind as a quiet word, its title, a send step's email with
 * its variables as chips, its choices and what is wrong with it, and one pencil, which opens the
 * step's sheet (its words, moving it and removing it).
 */
export function Step(p: StepProps) {
  const { step, first, words, locked, fixed, onRead, onEdit, onChoose } = p;
  const kind = [words[step.kind], step.confidenceLabel].filter(Boolean).join(' · ');
  return (
    <View style={styles.row(first)}>
      <View style={styles.text}>
        <Text variant="caption" color="text-muted">
          {kind}
        </Text>
        <Text variant="body" weight="semibold" color="text-strong">
          {step.title}
        </Text>
        {/* The email's opening, whole; the rest is one tap away in the step's sheet. */}
        {step.body ? <Words text={step.body.split('\n\n')[0] ?? ''} /> : null}
        {step.detail ? (
          <Text variant="body-sm" color="text-muted">
            {step.detail}
          </Text>
        ) : null}
        {step.options ? <Options step={step} locked={locked} onChoose={onChoose} /> : null}
        {step.problem === 'choice' ? (
          <View style={styles.options}>
            <Chip tone="attention" icon="circle-help" size="sm">
              {step.problemLabel ?? ''}
            </Chip>
          </View>
        ) : null}
        {step.problem === 'unclear' ? (
          <Banner
            tone="error"
            icon="circle-alert"
            title={step.problemLabel}
            action={
              <Button size="sm" variant="secondary" onPress={onEdit}>
                {words.fixIt}
              </Button>
            }
          />
        ) : null}
        {p.children}
      </View>
      {onRead ? (
        <IconButton icon="mail" label={step.title} onPress={onRead} />
      ) : locked || fixed ? null : (
        <IconButton icon="pencil" label={`${words.edit} ${step.title}`} onPress={onEdit} />
      )}
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  row: (first: boolean) => ({
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.space['space-2'],
    paddingVertical: theme.space['space-3'],
    paddingStart: theme.space['space-4'],
    paddingEnd: theme.space['space-2'],
    borderTopWidth: first ? 0 : theme.border['border-width-hairline'],
    borderTopColor: theme.color['border-hairline'],
  }),
  text: { flex: 1, minWidth: 0, gap: theme.space['space-1'] },
  options: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: theme.space['space-2'],
  },
  tap: { minWidth: theme.size.target, minHeight: theme.size.target, justifyContent: 'center' },
}));
