import { Icon, type IconName, Text } from '@buffcore/ui';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

export interface CardProps {
  /** The card's quiet head ("Next step", "Need you"); leave out for a card with none. */
  title?: string;
  /** A glyph before the title. */
  icon?: IconName;
  /** What leads the title in place of a glyph: a workspace's mark, a face. */
  lead?: ReactNode;
  /** A word at the end of the head: quiet ("Product updates"), or a link when `onMeta` is set ("See all"). */
  meta?: string;
  onMeta?: () => void;
  /** Rows run edge to edge (a list of people with its own row padding); the head keeps its padding. */
  flush?: boolean;
  /** A small card (Home's figure tiles): 12 px padding and 4 px between its lines. */
  dense?: boolean;
  children: ReactNode;
  /** A band at the foot on the sunken surface (who on the team holds what), under a hairline. */
  foot?: ReactNode;
}

/**
 * A white card on the canvas, lifted by `shadow-panel` with no drawn border (DESIGN.md, depth level
 * 3). Every screen's cards are this one: a quiet head (its title at `body-lg` 560, over the rows,
 * as look C's are), the content, and an optional band at the foot.
 */
export function Card(p: CardProps) {
  const { title, icon, meta, onMeta, flush = false, dense = false } = p;
  const head =
    title || meta ? (
      <View style={styles.head(flush)}>
        <View style={styles.title}>
          {p.lead ?? (icon ? <Icon name={icon} size="sm" color="text-body" /> : null)}
          {title ? (
            <Text variant="body-lg" weight="semibold" color="text-strong">
              {title}
            </Text>
          ) : null}
        </View>
        {meta && onMeta ? (
          <Pressable accessibilityRole="link" onPress={onMeta} style={styles.link}>
            <Text variant="label" weight="medium" color="text-muted">
              {meta}
            </Text>
          </Pressable>
        ) : meta ? (
          <Text variant="label" weight="medium" color="text-muted">
            {meta}
          </Text>
        ) : null}
      </View>
    ) : null;
  return (
    <View style={styles.card}>
      <View style={styles.body(flush, dense, Boolean(head))}>
        {head}
        {p.children}
      </View>
      {p.foot ? <View style={styles.foot}>{p.foot}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  card: {
    overflow: 'hidden',
    borderRadius: theme.radius['radius-panel'],
    backgroundColor: theme.color['surface-panel'],
    boxShadow: theme.shadow['shadow-panel'],
  },
  /** A flush card with no head starts with its first row, never an empty band above it. */
  body: (flush: boolean, dense: boolean, head: boolean) => ({
    gap: flush ? 0 : theme.space[dense ? 'space-1' : 'space-3'],
    padding: flush ? 0 : theme.space[dense ? 'space-3' : 'space-4'],
    paddingTop: flush && !head ? 0 : theme.space[dense ? 'space-3' : 'space-4'],
  }),
  // The end word ("See it") keeps the head's line; a long title wraps in its own room.
  head: (flush: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.space['space-2'],
    paddingHorizontal: flush ? theme.space['space-4'] : 0,
    paddingBottom: flush ? theme.space['space-2'] : 0,
  }),
  title: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
    minWidth: 0,
    gap: theme.space['space-2'],
  },
  /** A 44 px tap area around the quiet word, as every control on the desk has. */
  link: {
    minHeight: theme.size['control-lg'],
    minWidth: theme.size['control-lg'],
    alignItems: 'flex-end',
    justifyContent: 'center',
    marginVertical: -theme.space['space-3'],
  },
  foot: {
    paddingHorizontal: theme.space['space-4'],
    paddingVertical: theme.space['space-3'],
    borderTopWidth: theme.border['border-width-hairline'],
    borderTopColor: theme.color['border-hairline'],
    backgroundColor: theme.color['surface-sunken'],
  },
}));
