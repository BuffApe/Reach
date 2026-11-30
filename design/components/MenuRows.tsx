import type { ColorToken } from '@buffcore/tokens';
import { focusRing, Icon, type IconName, Text } from '@buffcore/ui';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Card } from './Card.tsx';

/** Where a row's thing stands, at its end: a glyph and a word ("Connected"), or a quiet word ("Not yet"). */
export interface MenuStatus {
  word: string;
  /** It is done (connected, saved): a check in `success-ink` before the word. */
  done?: boolean;
}

/** One way into a part of the app: its glyph, its name, one line of what it holds. */
export interface MenuItem {
  id: string;
  icon: IconName;
  label: string;
  /** One muted line, cut at its end: what it holds. No period. */
  help?: string;
  /** An amount at the end, in tabular figures ("$1.94"). */
  value?: string;
  /** Where it stands, at the end; never a chip. */
  status?: MenuStatus;
  onPress: () => void;
}

export interface MenuRowsProps {
  /** The card's quiet head ("Your workspace"); left out, the card starts with its first row. */
  title?: string;
  items: readonly MenuItem[];
  /** A tablet or computer: 44 px rows in the desk's sizes, as the rail's are. */
  desk?: boolean;
}

interface PressState {
  pressed: boolean;
  hovered?: boolean;
  focused?: boolean;
}

/** Each row's least height: a phone's thumb, and the desk's denser list. */
const ROW = { phone: 56, desk: 44 } as const;

/**
 * More's sections as rows in one white card (PEOPLE-16), never BuffCore's settings rows on the bare
 * canvas: a 20 px muted glyph, the name semibold over one muted line cut at its end, then an amount
 * or where it stands as a glyph and a word, and a chevron. 56 px on a phone, 44 on a desk, with
 * hairlines from where the words start.
 */
export function MenuRows(p: MenuRowsProps) {
  const desk = Boolean(p.desk);
  return (
    <Card title={p.title} flush>
      <View role="list" accessibilityLabel={p.title} style={styles.list(Boolean(p.title))}>
        {p.items.map((item, i) => (
          <Row key={item.id} item={item} desk={desk} first={i === 0} />
        ))}
      </View>
    </Card>
  );
}

function Row({ item, desk, first }: { item: MenuItem; desk: boolean; first: boolean }) {
  const words = [item.label, item.help, item.value, item.status?.word].filter(Boolean).join(', ');
  return (
    <Pressable
      role="button"
      accessibilityLabel={words}
      onPress={item.onPress}
      style={(s: PressState) => [
        styles.row(desk, s.pressed, Boolean(s.hovered)),
        styles.focus(s.focused),
      ]}
    >
      <Icon name={item.icon} size="md" color="text-muted" />
      <View style={styles.words(first)}>
        <View style={styles.grow}>
          <Text variant={desk ? 'label' : 'body'} weight="semibold" color="text-strong">
            {item.label}
          </Text>
          {item.help ? (
            <Text variant={desk ? 'caption' : 'body-sm'} color="text-muted">
              {item.help}
            </Text>
          ) : null}
        </View>
        <End item={item} desk={desk} />
        <Icon name="chevron-right" size="sm" color="text-subtle" />
      </View>
    </Pressable>
  );
}

/** The amount, or where it stands: a check and the word when done, the word alone when not yet. */
function End({ item, desk }: { item: MenuItem; desk: boolean }) {
  const size = desk ? 'label' : 'body-sm';
  if (item.value) {
    return (
      <Text variant={desk ? 'label' : 'body'} weight="semibold" color="text-strong" tabular>
        {item.value}
      </Text>
    );
  }
  if (!item.status) return null;
  const ink: ColorToken = item.status.done ? 'success-ink' : 'text-muted';
  return (
    <View style={styles.status}>
      {item.status.done ? <Icon name="circle-check" size="sm" color={ink} /> : null}
      <Text variant={size} color="text-muted">
        {item.status.word}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  /** The rows keep 8 px of air from the card's edges, as the head keeps above them. */
  list: (head: boolean) => ({
    paddingTop: head ? 0 : theme.space['space-2'],
    paddingBottom: theme.space['space-2'],
  }),
  row: (desk: boolean, pressed: boolean, hovered: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space[desk ? 'space-3' : 'space-4'],
    minHeight: ROW[desk ? 'desk' : 'phone'],
    paddingStart: theme.space['space-4'],
    backgroundColor: pressed
      ? theme.color['surface-pressed']
      : hovered
        ? theme.color['surface-hover']
        : 'transparent',
  }),
  focus: (focused?: boolean) => focusRing(theme, focused),
  /** The hairline runs from where the words start to the card's end, as the comp's lists do. */
  words: (first: boolean) => ({
    flex: 1,
    minWidth: 0,
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space['space-2'],
    // Two lines that never wrap fill the row's least height: 56 on a phone, 44 on a desk.
    paddingVertical: theme.space['space-1'],
    paddingEnd: theme.space['space-3'],
    borderTopWidth: first ? 0 : theme.border['border-width-hairline'],
    borderTopColor: theme.color['border-hairline'],
  }),
  grow: { flex: 1, minWidth: 0 },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space['space-1'],
    flexShrink: 0,
  },
}));
