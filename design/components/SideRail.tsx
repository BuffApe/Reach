import { focusRing, Icon, Text } from '@buffcore/ui';
import { Pressable, ScrollView, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Key } from '../parts/Key.tsx';
import { Mark } from '../parts/Mark.tsx';
import { Foot } from '../rail/Foot.tsx';
import type { RailItem, SideRailProps } from '../rail/types.ts';
import { reachShadow } from '../reach-tokens.ts';
import { Face } from './Face.tsx';

export type { RailGroup, RailItem, RailMate, SideRailProps } from '../rail/types.ts';

/** The views column on a computer, on the canvas itself; a narrow rail of glyphs on a tablet. */
export function SideRail(p: SideRailProps) {
  const wide = (p.width ?? 'wide') === 'wide';
  const current: readonly string[] = typeof p.current === 'string' ? [p.current] : p.current;
  return (
    <View role="navigation" style={styles.rail(wide)}>
      <Business name={p.business} wide={wide} onPress={p.onBusiness} />
      {wide ? <Tools {...p} /> : null}
      <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
        {p.groups.map((group, i) => (
          <View key={group.key} style={styles.group(wide, i > 0 && !group.head)}>
            {group.head && wide ? (
              <View style={styles.head}>
                <Text variant="caption" weight="semibold" color="text-muted">
                  {group.head}
                </Text>
              </View>
            ) : null}
            {group.items.map((item) => (
              <Item
                key={item.key}
                item={item}
                wide={wide}
                mark={
                  current.includes(item.key) ? 'on' : item.key === p.section ? 'ink' : undefined
                }
                onPress={() => p.onSelect?.(item.key)}
              />
            ))}
          </View>
        ))}
      </ScrollView>
      {wide ? <Foot {...p} /> : null}
    </View>
  );
}

/**
 * The workspace open: its mark, then its name on a computer. With another to switch to, it is a
 * button with a chevron after the name (by the mark on a tablet); with only one, it only names it.
 */
function Business({ name, wide, onPress }: { name: string; wide: boolean; onPress?: () => void }) {
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : 'header'}
      accessibilityLabel={name}
      disabled={!onPress}
      onPress={onPress}
      style={(s: Press) => [
        styles.business(wide, Boolean(onPress && s.hovered)),
        styles.focus(s.focused),
      ]}
    >
      <Mark name={name} />
      {wide ? (
        <View style={styles.name}>
          <Text variant="body-sm" weight="bold" color="text-strong" numberOfLines={1}>
            {name}
          </Text>
        </View>
      ) : null}
      {onPress ? <Icon name="chevron-down" size="sm" color="text-muted" /> : null}
    </Pressable>
  );
}

/** Search, with its key, and the pen to write something new: chips drawn 32 px, tapped at 44. */
function Tools({ searchLabel, onSearch, newLabel, onNew }: SideRailProps) {
  if (!searchLabel && !newLabel) return null;
  return (
    <View style={styles.tools}>
      {searchLabel ? (
        <Pressable
          accessibilityRole="search"
          accessibilityLabel={searchLabel}
          onPress={onSearch}
          style={styles.target(true)}
        >
          {(s: Press) => (
            <View style={[styles.chip(true), styles.focus(s.focused)]}>
              <Icon name="search" size="sm" color="text-muted" />
              <View style={styles.fill}>
                <Text variant="label" weight="regular" color="text-muted" numberOfLines={1}>
                  {searchLabel}
                </Text>
              </View>
              <Key>/</Key>
            </View>
          )}
        </Pressable>
      ) : null}
      {newLabel ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={newLabel}
          onPress={onNew}
          style={styles.target(false)}
        >
          {(s: Press) => (
            <View style={[styles.chip(false), styles.focus(s.focused)]}>
              <Icon name="pencil" size="sm" color="text-strong" />
            </View>
          )}
        </Pressable>
      ) : null}
    </View>
  );
}

interface Press {
  pressed: boolean;
  hovered?: boolean;
  focused?: boolean;
}

/**
 * A view. On a computer it is drawn 32 px tall, 4 px from the next (a 36 px pitch, as look C's
 * rail), in a 44 px tap that reaches 4 px into its neighbours'; a tablet's glyph keeps its own
 * 44 px tap (SYS-11). `on` wears the raised chip; `ink` is the section the open view is in: ink
 * and semibold, no chip.
 */
function Item({
  item,
  wide,
  mark,
  onPress,
}: {
  item: RailItem;
  wide: boolean;
  mark?: 'on' | 'ink';
  onPress: () => void;
}) {
  const on = mark === 'on';
  const ink = mark !== undefined;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      accessibilityLabel={item.count ? `${item.label}, ${item.count}` : item.label}
      onPress={onPress}
      style={styles.tap(wide)}
    >
      {(s: Press) => (
        <View style={[styles.item(wide, on, s.pressed, s.hovered), styles.focus(s.focused)]}>
          {item.face ? (
            <Face {...item.face} size={20} />
          ) : item.icon ? (
            <Icon
              name={item.icon}
              size={wide ? 'sm' : 'md'}
              color={ink ? 'text-strong' : 'text-muted'}
            />
          ) : null}
          <View style={wide ? styles.fill : undefined}>
            <Text
              variant={wide ? 'label' : 'caption'}
              weight={ink ? 'semibold' : 'medium'}
              color={ink ? 'text-strong' : 'text-body'}
              align={wide ? undefined : 'center'}
              numberOfLines={wide ? 1 : undefined}
            >
              {item.label}
            </Text>
          </View>
          {wide && item.count ? (
            <Text variant="caption" color={ink ? 'text-strong' : 'text-muted'} tabular>
              {item.count}
            </Text>
          ) : null}
        </View>
      )}
    </Pressable>
  );
}

/** The views column's width on a computer (DESIGN.md, ListDetail). */
const WIDE = 216;
/** How tall a views item, search and the pen are drawn (DESIGN.md, SideRail). */
const DRAWN = 32;

const styles = StyleSheet.create((theme, rt) => ({
  rail: (wide: boolean) => ({
    width: wide ? WIDE : theme.space['space-20'],
    height: '100%',
    paddingTop: rt.insets.top + theme.space['space-2'],
    paddingBottom: rt.insets.bottom + theme.space['space-2'],
    paddingStart: theme.space[wide ? 'space-3' : 'space-2'],
    paddingEnd: theme.space[wide ? 'space-1' : 'space-2'],
    backgroundColor: theme.color['surface-canvas'],
  }),
  focus: (focused?: boolean) => focusRing(theme, focused),
  business: (wide: boolean, hovered?: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: wide ? 'flex-start' : 'center',
    gap: theme.space['space-2'],
    minHeight: theme.size.target,
    paddingHorizontal: theme.space['space-2'],
    borderRadius: theme.radius['radius-control'],
    backgroundColor: hovered ? theme.color['surface-hover'] : 'transparent',
  }),
  /** Search and the pen sit side by side; their tap areas' margins make the gap between the chips. */
  tools: { flexDirection: 'row' },
  /** A 44 px tap area round a smaller drawn shape: search stretches, the pen is square. */
  target: (grow: boolean) => ({
    flexGrow: grow ? 1 : 0,
    flexShrink: grow ? 1 : 0,
    minWidth: theme.size.target,
    minHeight: theme.size.target,
    alignItems: grow ? 'stretch' : 'center',
    justifyContent: 'center',
  }),
  /** Search and the pen: white chips raised a little off the canvas. */
  chip: (grow: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: grow ? 'flex-start' : 'center',
    gap: theme.space['space-2'],
    width: grow ? undefined : DRAWN,
    height: DRAWN,
    paddingStart: grow ? theme.space['space-3'] : 0,
    paddingEnd: grow ? theme.space['space-2'] : 0,
    borderRadius: theme.radius['radius-control'],
    backgroundColor: theme.color['surface-panel'],
    boxShadow: reachShadow(theme, 'shadow-raised'),
  }),
  /**
   * A views item taps at 44 px. On a computer the tap reaches 4 px above its 32 px shape and 8 px
   * below, so at a 36 px pitch it overlaps the next one's by 8 px: the gap and the next shape's
   * first 4 px, which the next item, drawn over it, takes. A shape is all its own item's.
   */
  tap: (wide: boolean) => {
    // Half of what a 44 px tap has over the 36 px pitch (a 32 px shape and a 4 px gap): 4 px.
    const over = wide ? (theme.size.target - DRAWN - theme.space['space-1']) / 2 : 0;
    return {
      minHeight: theme.size.target,
      marginVertical: -over,
      paddingTop: over,
      justifyContent: wide ? 'flex-start' : 'center',
    };
  },
  scroll: { flex: 1, minHeight: 0 },
  /** On a computer a group after the first stands 8 px further off (the items' pitch is `tap`'s). */
  group: (wide: boolean, apart: boolean) => ({
    paddingTop: wide && apart ? theme.space['space-2'] : 0,
  }),
  head: {
    paddingTop: theme.space['space-3'],
    paddingHorizontal: theme.space['space-2'],
  },
  item: (wide: boolean, on: boolean, pressed: boolean, hovered?: boolean) => ({
    flexDirection: wide ? 'row' : 'column',
    alignItems: 'center',
    gap: theme.space[wide ? 'space-2' : 'space-1'],
    minHeight: wide ? DRAWN : theme.size.target,
    paddingVertical: wide ? 0 : theme.space['space-2'],
    paddingHorizontal: theme.space[wide ? 'space-2' : 'space-1'],
    borderRadius: theme.radius['radius-control'],
    backgroundColor: on
      ? theme.color['surface-panel']
      : pressed
        ? theme.color['surface-pressed']
        : hovered
          ? theme.color['surface-hover']
          : 'transparent',
    boxShadow: on ? reachShadow(theme, 'shadow-raised') : undefined,
  }),
  fill: { flex: 1, minWidth: 0 },
  /** The workspace's name hugs its text, so the chevron sits right after it (look C's `.ws`). */
  name: { flexShrink: 1, minWidth: 0 },
}));
