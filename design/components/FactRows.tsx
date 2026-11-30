import { focusRing, Icon, Text } from '@buffcore/ui';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

/** One fact: what it is, then what it holds ("Time zone", "Pacific Time"). */
export interface Fact {
  id: string;
  /** What it is, short ("Came from", "Time zone"). */
  label: string;
  /** What it holds, in plain words or a formatted figure. */
  value: string;
  /** One quiet line under the value: where it came from ("From your file"). */
  help?: string;
  /** Tabular figures, for a count, a time or an amount. */
  tabular?: boolean;
  /** The row opens something (a sheet, a screen): the whole row presses, with a chevron at the end. */
  onPress?: () => void;
}

export interface FactRowsProps {
  facts: readonly Fact[];
  /** In a desk pane or on a computer: values at `body-sm`, as a computer reads. */
  desk?: boolean;
  /** Counts and amounts: the label takes the row, with its help under it, and the value its end. */
  ends?: boolean;
}

interface Press {
  pressed: boolean;
  hovered?: boolean;
  focused?: boolean;
}

/**
 * Facts and settings as one calm part (DESIGN.md, FactRows): the label in `text-muted` in a column
 * of its own, the value in `text-body`, hairlines between rows, and a chevron only where a row opens
 * something. Never an icon, a title, a subtitle and a chevron for what is only a fact (tell 2).
 * Each row is padded 12 px above and below, and the rows reach 12 px into what holds them, so the
 * first and last words sit on a card's own padding, with no empty band.
 */
export function FactRows({ facts, desk = false, ends = false }: FactRowsProps) {
  return (
    <View style={styles.rows}>
      {facts.map((fact, i) => (
        <Row key={fact.id} fact={fact} desk={desk} ends={ends} first={i === 0} />
      ))}
    </View>
  );
}

interface RowProps {
  fact: Fact;
  desk: boolean;
  ends: boolean;
  first: boolean;
}

function Row({ fact, desk, ends, first }: RowProps) {
  const help = fact.help ? (
    <Text variant="caption" color="text-muted">
      {fact.help}
    </Text>
  ) : null;
  const body = (
    <>
      <View style={styles.label(desk, ends)}>
        <Text variant="label" color="text-muted">
          {fact.label}
        </Text>
        {ends ? help : null}
      </View>
      <View style={styles.value(ends)}>
        <Text variant={desk ? 'body-sm' : 'body'} color="text-body" tabular={fact.tabular}>
          {fact.value}
        </Text>
        {ends ? null : help}
      </View>
      {fact.onPress ? (
        <View style={styles.chevron(desk)}>
          <Icon name="chevron-right" size="sm" color="text-subtle" />
        </View>
      ) : null}
    </>
  );
  if (!fact.onPress) return <View style={styles.row(first)}>{body}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${fact.label}, ${fact.value}`}
      onPress={fact.onPress}
      style={(s: Press) => [
        styles.row(first),
        styles.press(s.pressed, Boolean(s.hovered)),
        styles.focus(s.focused),
      ]}
    >
      {body}
    </Pressable>
  );
}

/** The label column: "Time zone" or "Came from" on one line, and never more than 160 px. */
const LABEL_MIN = 96;
const LABEL_MAX = 160;

const styles = StyleSheet.create((theme) => {
  const line = (desk: boolean) =>
    theme.lineHeight[desk ? 'line-height-body-sm' : 'line-height-body'];
  return {
    rows: { marginVertical: -theme.space['space-3'] },
    row: (first: boolean) => ({
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: theme.space['space-3'],
      paddingVertical: theme.space['space-3'],
      borderTopWidth: first ? 0 : theme.border['border-width-hairline'],
      borderTopColor: theme.color['border-hairline'],
    }),
    press: (pressed: boolean, hovered: boolean) => ({
      minHeight: theme.size.target,
      backgroundColor: pressed
        ? theme.color['surface-pressed']
        : hovered
          ? theme.color['surface-hover']
          : 'transparent',
    }),
    focus: (focused?: boolean) => focusRing(theme, focused),
    /** The label's 18 px line sits centered on the value's first line. */
    label: (desk: boolean, ends: boolean) => ({
      ...(ends
        ? { flex: 1, minWidth: 0 }
        : { width: '30%', minWidth: LABEL_MIN, maxWidth: LABEL_MAX }),
      paddingTop: (line(desk) - theme.lineHeight['line-height-label']) / 2,
    }),
    value: (ends: boolean) =>
      ends ? { flexShrink: 0, maxWidth: '50%', alignItems: 'flex-end' } : { flex: 1, minWidth: 0 },
    chevron: (desk: boolean) => ({ height: line(desk), justifyContent: 'center' }),
  };
});
