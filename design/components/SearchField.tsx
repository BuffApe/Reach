import { focusRing, Icon, Text, TextField } from '@buffcore/ui';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

export interface SearchFieldProps {
  /** What it searches ("Search people"): read aloud, never drawn over the field (tell 11). */
  label: string;
  /** The words in the empty field ("A name or an email"); left out, the label. */
  hint?: string;
  /** What is typed. With `onChange` it is a field; without, it is a way into search (`onPress`). */
  value?: string;
  onChange?: (value: string) => void;
  /** Enter, or the keyboard's search key. */
  onSubmit?: () => void;
  /** Opens search elsewhere (the Inbox's views on a phone): the field's look, as one button. */
  onPress?: () => void;
  /** `pill` on a phone (the default), `box` on a computer, as DESIGN gives search. */
  shape?: 'pill' | 'box';
  autoFocus?: boolean;
}

/**
 * Search, drawn one way everywhere (SYS-16): a search glyph at the start, then the quiet field with
 * its hint, inside a pill on a phone or a box on a computer, on `surface-sunken` with a hairline
 * edge. No label over it: the label is read aloud.
 */
export function SearchField(p: SearchFieldProps) {
  const shape = p.shape ?? 'pill';
  const hint = p.hint ?? p.label;
  if (!p.onChange) {
    return (
      <Pressable
        accessibilityRole="search"
        accessibilityLabel={p.label}
        onPress={p.onPress}
        style={(s: { pressed: boolean; focused?: boolean }) => [
          styles.edge(shape, s.pressed),
          styles.button,
          styles.focus(s.focused),
        ]}
      >
        <Icon name="search" size="sm" color="text-muted" />
        <View style={styles.fill}>
          <Text color="text-muted" numberOfLines={1}>
            {hint}
          </Text>
        </View>
      </Pressable>
    );
  }
  return (
    <View style={styles.edge(shape, false)}>
      <Icon name="search" size="sm" color="text-muted" />
      <View style={styles.fill}>
        <TextField
          label={p.label}
          value={p.value ?? ''}
          onChange={p.onChange}
          onSubmit={p.onSubmit}
          placeholder={hint}
          // Quiet inside the edge: its label is hidden and read aloud, and the edge is the field's.
          variant="quiet"
          autoFocus={p.autoFocus}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  /** The field's edge: round on a phone, the control's corners on a computer. */
  edge: (shape: 'pill' | 'box', pressed: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space['space-1'],
    minHeight: theme.size.target,
    paddingStart: theme.space['space-3'],
    // The field's square end stays clear of the pill's round one.
    paddingEnd: theme.space[shape === 'pill' ? 'space-4' : 'space-1'],
    borderRadius: shape === 'pill' ? theme.size.target / 2 : theme.radius['radius-control'],
    borderWidth: theme.border['border-width-hairline'],
    borderColor: theme.color['border-control'],
    backgroundColor: theme.color[pressed ? 'surface-pressed' : 'surface-sunken'],
  }),
  /** As a button, its hint sits where a field's would. */
  button: { gap: theme.space['space-2'], paddingEnd: theme.space['space-3'] },
  fill: { flex: 1, minWidth: 0 },
  focus: (focused?: boolean) => focusRing(theme, focused),
}));
