import { Icon, Text } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { reachRadius } from '../reach-tokens.ts';
import { ChoiceChips } from './ChoiceRows.tsx';

export interface TemplateOption {
  id: string;
  /** The template's name ("Welcome", "Order shipped"). */
  label: string;
  /** One line of what it says, shown when it is chosen. */
  preview: string;
}

export interface TemplatePickerProps {
  /** "Start from a template". */
  title: string;
  /** The templates for this purpose and channel. May be empty. */
  templates: readonly TemplateOption[];
  /** "Start blank". */
  blankLabel: string;
  /** The template chosen; `null` is blank. */
  selected: string | null;
  onSelect: (id: string | null) => void;
  /** Said when there are no templates for this yet ("No templates for this yet."). */
  noneLabel: string;
  /** "Preview". */
  previewLabel: string;
}

const BLANK = '__blank';

/**
 * Start a message from a template, or blank, as chips in ink (a template is content, SEND-06), and
 * see a line of what the chosen template says.
 */
export function TemplatePicker(p: TemplatePickerProps) {
  const chosen = p.templates.find((t) => t.id === p.selected);
  return (
    <View style={styles.box}>
      <ChoiceChips
        label={p.title}
        options={[{ id: BLANK, label: p.blankLabel }, ...p.templates]}
        selected={p.selected ?? BLANK}
        onSelect={(id) => p.onSelect(id === BLANK ? null : id)}
      />
      {p.templates.length === 0 ? (
        <Text variant="body-sm" color="text-muted">
          {p.noneLabel}
        </Text>
      ) : null}
      {chosen ? (
        <View style={styles.preview}>
          <Text variant="caption" color="text-muted">
            {p.previewLabel}
          </Text>
          <Text variant="body-sm">{chosen.preview}</Text>
        </View>
      ) : null}
    </View>
  );
}

/** Whether the variable has a value for this person. */
export type VariableState = 'filled' | 'empty' | 'unknown';

export interface VariableChipProps {
  /** The variable in plain words ("First name"). */
  name: string;
  state: VariableState;
  /** In a preview: the sample value it is filled with ("Dana"). Otherwise the chip shows its name. */
  value?: string;
  preview?: boolean;
  /** Said when it has no value, and the send is held ("First name is empty. Held until filled."). */
  emptyLabel: string;
  /** Said when it is not a variable we know ("Unknown variable"). */
  unknownLabel: string;
}

/**
 * A variable as the comp's one chip (SEND-21): its name, semibold, on the ink wash that the update
 * card and the recipe draw, never braces and never a sentence inside it. In a preview it holds the
 * sample value. An empty one adds an `attention-ink` glyph inside it, an unknown one a `error-ink`
 * glyph; what that means is said once under the body, and read aloud here.
 */
export function VariableChip(p: VariableChipProps) {
  const look =
    p.state === 'unknown'
      ? { icon: 'circle-help' as const, ink: 'error-ink' as const, said: p.unknownLabel }
      : p.state === 'empty'
        ? { icon: 'circle-alert' as const, ink: 'attention-ink' as const, said: p.emptyLabel }
        : null;
  const shown = p.preview && p.state === 'filled' ? (p.value ?? p.name) : p.name;
  return (
    <View
      style={styles.chip}
      accessibilityLabel={look ? `${shown}: ${look.said}` : shown}
      accessible
    >
      {look ? <Icon name={look.icon} size="sm" color={look.ink} /> : null}
      <Text variant="body-sm" weight="semibold" color="text-strong">
        {shown}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  box: { gap: theme.space['space-3'] },
  /** The update card's and the recipe's chip: the ink wash, 4 px corners, a glyph inside when held. */
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: theme.space['space-1'],
    paddingHorizontal: theme.space['space-1'],
    borderRadius: reachRadius(theme, 'radius-key'),
    backgroundColor: theme.tokens['ink-wash'],
  },
  preview: {
    gap: theme.space['space-1'],
    padding: theme.space['space-3'],
    borderRadius: theme.radius['radius-control'],
    backgroundColor: theme.color['surface-sunken'],
  },
}));
