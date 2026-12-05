import { focusRing, Icon, Text } from '@buffcore/ui';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

export interface FilterOption {
  id: string;
  label: string;
}

/** One way to narrow a list ("Tag", "Topic", "Holder"), with the choices it offers. */
export interface FilterDef {
  id: string;
  label: string;
  options: readonly FilterOption[];
  /** The id of the chosen option; leave out when the filter is not used. */
  value?: string;
}

/** The menu's first choice, which turns a filter off. */
export const ANY = '__any';

/**
 * One row under the choices that keeps what is chosen as how the list opens (Sent's "Open Sent like
 * this each time").
 */
export interface FilterKeep {
  label: string;
  /** What is chosen now is how the list opens: the row has its check. */
  kept: boolean;
  /** Checks it, or unchecks it; the menu stays open, so the check shows. */
  onPress: () => void;
}

export interface FilterMenuProps {
  filters: readonly FilterDef[];
  /** The filter whose menu is open; nothing is drawn when none is. */
  openId?: string | null;
  /** The first choice's words ("Any", "Everyone"). */
  any: string;
  onOpen: (id: string | null) => void;
  /** A choice; `null` turns the filter off. */
  onChange: (id: string, option: string | null) => void;
  /** The edge it opens from: its chips' start, or their end when they sit at a bar's end. */
  at?: 'start' | 'end';
  /**
   * `under` its chips, as FilterBar draws it; `over` the top of what it follows, as a page draws
   * it for chips in its bar, since the app's frame lays the page over its top bar.
   */
  place?: 'under' | 'over';
  /** A row under a hairline after the choices, that keeps the choice; none by default. */
  keep?: FilterKeep;
}

/**
 * The open filter's choices, floating with `shadow-overlay`: hairline rows, the chosen one with an
 * ink check. A choice closes it. Under them, `keep` when given, a check of its own.
 */
export function FilterMenu(p: FilterMenuProps) {
  const open = p.filters.find((f) => f.id === p.openId);
  if (!open) return null;
  const value = open.value ?? ANY;
  const options = [{ id: ANY, label: p.any }, ...open.options];
  return (
    <View style={[styles.menu, styles.edge(p.at ?? 'start', p.place ?? 'under')]}>
      <View role="radiogroup" accessibilityLabel={open.label}>
        {options.map((o, i) => {
          const chosen = o.id === value;
          return (
            <Pressable
              key={o.id}
              role="radio"
              aria-checked={chosen}
              accessibilityLabel={o.label}
              onPress={() => {
                p.onChange(open.id, o.id === ANY ? null : o.id);
                p.onOpen(null);
              }}
              style={(s: Lit) => [
                styles.item(i > 0, s.pressed || Boolean(s.hovered)),
                styles.focus(s.focused),
              ]}
            >
              <View style={styles.grow}>
                <Text
                  weight={chosen ? 'semibold' : 'regular'}
                  color="text-strong"
                  numberOfLines={1}
                >
                  {o.label}
                </Text>
              </View>
              {chosen ? <Icon name="check" size="sm" color="text-strong" /> : null}
            </Pressable>
          );
        })}
      </View>
      {p.keep ? <KeepRow keep={p.keep} /> : null}
    </View>
  );
}

type Lit = { pressed: boolean; hovered?: boolean; focused?: boolean };

/** The row that keeps the choice: its words, and an ink check while it is kept. */
function KeepRow({ keep }: { keep: FilterKeep }) {
  return (
    <Pressable
      role="checkbox"
      aria-checked={keep.kept}
      accessibilityLabel={keep.label}
      onPress={keep.onPress}
      style={(s: Lit) => [
        styles.item(true, s.pressed || Boolean(s.hovered)),
        styles.keep,
        styles.focus(s.focused),
      ]}
    >
      <View style={styles.grow}>
        <Text color="text-strong" numberOfLines={2}>
          {keep.label}
        </Text>
      </View>
      {keep.kept ? <Icon name="check" size="sm" color="text-strong" /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create((theme) => ({
  /** What floats takes `shadow-overlay` (DESIGN, depth). */
  menu: {
    position: 'absolute',
    // As wide as the rail: room for a kind's word and its check.
    minWidth: theme.size['width-rail'],
    paddingVertical: theme.space['space-1'],
    borderRadius: theme.radius['radius-overlay'],
    borderWidth: theme.border['border-width-hairline'],
    borderColor: theme.color['border-hairline'],
    backgroundColor: theme.color['surface-panel'],
    boxShadow: theme.shadow['shadow-overlay'],
  },
  edge: (at: 'start' | 'end', place: 'under' | 'over') => ({
    top: place === 'under' ? ('100%' as const) : 0,
    ...(at === 'end' ? { end: 0 } : { start: 0 }),
  }),
  item: (divided: boolean, lit: boolean) => ({
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.space['space-3'],
    minHeight: theme.size.target,
    paddingHorizontal: theme.space['space-4'],
    borderTopWidth: divided ? theme.border['border-width-hairline'] : 0,
    borderTopColor: theme.color['border-hairline'],
    backgroundColor: lit ? theme.color['surface-hover'] : 'transparent',
  }),
  /** Set apart from the choices: a step of space over its hairline. */
  keep: { marginTop: theme.space['space-1'] },
  focus: (focused?: boolean) => focusRing(theme, focused),
  grow: { flex: 1, minWidth: 0 },
}));
