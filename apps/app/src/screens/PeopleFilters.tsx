import { focusRing, Icon, Text } from '@buffcore/ui';
import { useEffect, useRef } from 'react';
import { type LayoutChangeEvent, Pressable, ScrollView, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { InkChip } from '../../../../design/parts/InkChip.tsx';

/** How much of the chip before the chosen one stays in view, so the row reads as one that scrolls. */
const EDGE = 24;

interface PressState {
  pressed: boolean;
  focused?: boolean;
}

/**
 * One line in place of three figures ("300 people · 287 agreed to email"); it opens who agreed.
 * Topics, when there is the screen, is a quiet word at its end. Under a phone's large title it is
 * the title's one muted line, 4 px under it (`under`), its 44 px taps drawn into the space around.
 */
export function Summary(p: {
  text: string;
  onOpen: () => void;
  topics?: string;
  onTopics?: () => void;
  under?: boolean;
}) {
  return (
    <View style={styles.line(Boolean(p.under))}>
      <Pressable
        accessibilityRole="button"
        onPress={p.onOpen}
        style={(s: PressState) => [styles.summary, styles.focus(s.focused)]}
      >
        <Text color="text-muted">{p.text}</Text>
      </Pressable>
      {p.topics && p.onTopics ? (
        <Pressable
          accessibilityRole="button"
          onPress={p.onTopics}
          style={(s: PressState) => [styles.topics, styles.focus(s.focused)]}
        >
          <Text variant="label" weight="semibold" color="text-strong">
            {p.topics}
          </Text>
          <Icon name="chevron-right" size="sm" color="text-subtle" />
        </Pressable>
      ) : null}
    </View>
  );
}

/**
 * The tag filter as one row of chips that scrolls sideways when there are many. The chosen chip is
 * solid ink, and the row scrolls to keep it in view.
 */
export function TagChips(p: {
  tags: readonly { id: string; label: string }[];
  selected: string;
  onSelect: (id: string) => void;
}) {
  const row = useRef<ScrollView>(null);
  const at = useRef(new Map<string, number>());
  const show = (id: string) => {
    const x = at.current.get(id);
    if (x !== undefined) row.current?.scrollTo({ x: Math.max(0, x - EDGE), animated: false });
  };
  // biome-ignore lint/correctness/useExhaustiveDependencies: only a new choice scrolls the row.
  useEffect(() => show(p.selected), [p.selected]);
  return (
    <ScrollView
      ref={row}
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.chipRow}
      contentContainerStyle={styles.chips}
    >
      {p.tags.map((tag) => (
        <Pressable
          key={tag.id}
          accessibilityRole="button"
          accessibilityState={{ selected: tag.id === p.selected }}
          onPress={() => p.onSelect(tag.id)}
          onLayout={(e: LayoutChangeEvent) => {
            at.current.set(tag.id, e.nativeEvent.layout.x);
            if (tag.id === p.selected) show(tag.id);
          }}
          style={styles.tap}
        >
          <InkChip on={tag.id === p.selected}>{tag.label}</InkChip>
        </Pressable>
      ))}
    </ScrollView>
  );
}

/** How far a 44 px tap reaches past what it draws, above and below: a line of body text, a chip. */
const reach = (target: number, drawn: number) => -(target - drawn) / 2;

const styles = StyleSheet.create((theme) => ({
  /**
   * Under the large title: the page's 24 px gap closed to 4 (BuffCore's comfortable Page gap is
   * `space-6`), and the taps' extra height drawn into the space around, so the rhythm is the text's.
   */
  line: (under: boolean) => ({
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: theme.space['space-3'],
    ...(under
      ? {
          marginTop:
            theme.space['space-1'] -
            theme.space['space-6'] +
            reach(theme.size.target, theme.lineHeight['line-height-body']),
          marginBottom: reach(theme.size.target, theme.lineHeight['line-height-body']),
        }
      : {}),
  }),
  summary: { flexShrink: 1, minHeight: theme.size.target, justifyContent: 'center' },
  /** A 44 px tap area round the quiet word. */
  topics: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space['space-1'],
    minHeight: theme.size.target,
  },
  focus: (focused?: boolean) => focusRing(theme, focused),
  /** The chips' row takes the drawn chip's height in the page; each tap still reaches 44 px. */
  chipRow: {
    flexGrow: 0,
    marginVertical: reach(
      theme.size.target,
      theme.lineHeight['line-height-caption'] +
        theme.space['space-1'] +
        2 * theme.border['border-width-hairline'],
    ),
  },
  chips: { flexDirection: 'row', gap: theme.space['space-2'] },
  /** The chip looks small; its tap area is as tall as every other target. */
  tap: { minHeight: theme.size.target, justifyContent: 'center' },
}));
