import { Icon, type IconName, Text } from '@buffcore/ui';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

/** Narrower than this (a phone) shows one pane at a time. */
export const SPLIT_FROM = 768;

/** How wide the window is: one pane at a time, the list beside the detail, or the whole desk. */
export type DeskSize = 'phone' | 'tablet' | 'desktop';

export interface ListDetailProps {
  size: DeskSize;
  /** The views column (a `SideRail`), on the canvas at the start; left out when the app's rail is there. */
  views?: ReactNode;
  list: ReactNode;
  /** The chosen thread or person; left out when nothing is chosen. */
  detail?: ReactNode;
  /** The person panel beside the thread, on a computer only. */
  person?: ReactNode;
  /** The quiet line in the detail's place while nothing is chosen ("Pick a conversation"). */
  hint: string;
  hintIcon?: IconName;
  /**
   * The panes hold whole screens that draw their own white cards (People and a person): no pane
   * fill and no shadow, so those cards sit on the canvas as Home's do, never a card in a pane.
   */
  bare?: boolean;
}

/**
 * The team's desk. On a computer, panes float on the canvas 8 px apart: the views column (no pane),
 * the list (368 px), the thread and the person. A tablet drops the person and narrows the list to
 * 320 px, so the thread is the wider pane; a phone shows one pane at a time, the detail once
 * something is chosen (its screen has back).
 */
export function ListDetail({
  size,
  views,
  list,
  detail,
  person,
  hint,
  hintIcon = 'message-square-text',
  bare = false,
}: ListDetailProps) {
  if (size === 'phone') return <View style={styles.single}>{detail ?? list}</View>;
  const withPerson = size === 'desktop' && Boolean(detail && person);
  return (
    <View style={styles.desk(Boolean(views))}>
      {views}
      <View style={[styles.pane(bare), styles.list(size === 'tablet')]}>{list}</View>
      <View style={[styles.pane(bare), styles.fill]}>
        {detail ?? (
          <View style={styles.hint}>
            <Icon name={hintIcon} size="lg" color="text-subtle" />
            <Text color="text-muted" align="center">
              {hint}
            </Text>
          </View>
        )}
      </View>
      {withPerson ? <View style={[styles.pane(bare), styles.person]}>{person}</View> : null}
    </View>
  );
}

/**
 * A pane's head: its title (`body-lg`), a quiet count, and its tools at the end. A list's title starts
 * where its rows' faces do; a detail's (`detail`) where its words do, as the thread's head (C-145).
 */
export function PaneHead({
  title,
  count,
  tools,
  detail = false,
}: {
  title: string;
  count?: string;
  tools?: ReactNode;
  detail?: boolean;
}) {
  return (
    <View style={styles.head(detail)}>
      <Text variant="body-lg" weight="semibold" color="text-strong" numberOfLines={1}>
        {title}
      </Text>
      {count ? (
        <Text variant="label" weight="regular" color="text-muted">
          {count}
        </Text>
      ) : null}
      <View style={styles.fill} />
      {tools}
    </View>
  );
}

/**
 * How wide a detail pane's words run on a computer, from its start edge: the thread's measure
 * (DESIGN.md, the thread's text at most about 640 px). Past it the pane's white runs on empty, so a
 * flow's switch stays near its words on a wide window (C-145).
 */
export const READING = 640;

/** The columns' widths on a computer (DESIGN.md, ListDetail); a tablet's list is narrower. */
const LIST = 368;
const LIST_TABLET = 320;
const PERSON = 280;

const styles = StyleSheet.create((theme) => ({
  single: { flex: 1 },
  /** The views column brings its own padding at the start. */
  desk: (views: boolean) => ({
    flex: 1,
    flexDirection: 'row',
    gap: theme.space['space-2'],
    paddingVertical: theme.space['space-2'],
    paddingStart: views ? 0 : theme.space['space-2'],
    paddingEnd: theme.space['space-2'],
    backgroundColor: theme.color['surface-canvas'],
  }),
  pane: (bare: boolean) => ({
    overflow: 'hidden',
    borderRadius: theme.radius['radius-panel'],
    backgroundColor: bare ? 'transparent' : theme.color['surface-panel'],
    boxShadow: bare ? 'none' : theme.shadow['shadow-panel'],
  }),
  /** On a tablet the thread needs the room more than the list does. */
  list: (tablet: boolean) => ({ width: tablet ? LIST_TABLET : LIST, flexShrink: 1 }),
  fill: { flex: 1, minWidth: 0 },
  person: { width: PERSON },
  hint: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.space['space-3'],
    padding: theme.space['space-6'],
  },
  /**
   * 56 px tall; a list's title starts where the rows' faces and the chips do, 16 px in (SYS-18), a
   * detail's 24 px in, where its words start.
   */
  head: (detail: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space['space-2'],
    height: theme.size.target + theme.space['space-3'],
    paddingStart: theme.space[detail ? 'space-6' : 'space-4'],
    paddingEnd: theme.space['space-3'],
  }),
}));
