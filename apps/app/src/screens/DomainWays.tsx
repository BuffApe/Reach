import { focusRing, Text } from '@buffcore/ui';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

/** One way mail can come in: its words, a line under them, and a mark at the end when it has one. */
export interface Way {
  id: string;
  label: string;
  sub?: string;
  /** The comp's way-mark: "Recommended", or "Coming soon" on a way that can't be picked yet. */
  mark?: string;
  /** Shown so she knows it exists, and not pickable (C-117's way, until it ships). */
  soon?: boolean;
}

interface PressState {
  pressed: boolean;
  hovered?: boolean;
  focused?: boolean;
}

/** The ring a 20 px radio draws in (ChoiceRows' size; there is no token for it). */
const RADIO = 20;
const DOT = 8;

/** The comp's way-mark: "Recommended", or "Coming soon". */
function Mark(p: { text: string }) {
  return (
    <View style={styles.pill}>
      <Text variant="caption" weight="medium" color="text-body">
        {p.text}
      </Text>
    </View>
  );
}

/**
 * Where mail comes in, as rows inside the receive card (look C, `phone-domain.png`'s ways): an ink
 * radio at the start on the title's line, the words, the way-mark pill under them (so a long label
 * keeps the whole row), and a hairline between rows. A way that is coming soon draws a quiet radio,
 * its words in the muted ink, and does nothing on a tap.
 */
export function DomainWays(p: {
  label: string;
  ways: readonly Way[];
  selected: string;
  onSelect: (id: string) => void;
}) {
  return (
    <View role="radiogroup" accessibilityLabel={p.label}>
      {p.ways.map((w, i) => {
        const on = !w.soon && w.id === p.selected;
        return (
          <Pressable
            key={w.id}
            role="radio"
            aria-checked={on}
            aria-disabled={w.soon}
            disabled={w.soon}
            accessibilityLabel={w.mark ? `${w.label}, ${w.mark}` : w.label}
            onPress={w.soon ? undefined : () => p.onSelect(w.id)}
            style={(s: PressState) => [
              styles.row(!w.soon && s.pressed, !w.soon && Boolean(s.hovered)),
              styles.focus(s.focused),
            ]}
          >
            <View style={styles.mark}>
              <View style={styles.radio(on, Boolean(w.soon))}>
                {on ? <View style={styles.dot} /> : null}
              </View>
            </View>
            <View style={styles.words(i === 0)}>
              <Text
                weight={on ? 'semibold' : 'regular'}
                color={w.soon ? 'text-muted' : 'text-strong'}
              >
                {w.label}
              </Text>
              {w.sub ? (
                <Text variant="body-sm" color="text-muted">
                  {w.sub}
                </Text>
              ) : null}
              {w.mark ? (
                <View style={styles.under}>
                  <Mark text={w.mark} />
                </View>
              ) : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  row: (pressed: boolean, hovered: boolean) => ({
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: theme.space['space-3'],
    minHeight: theme.size.target,
    borderRadius: theme.radius['radius-control'],
    backgroundColor: pressed
      ? theme.color['surface-pressed']
      : hovered
        ? theme.color['surface-hover']
        : 'transparent',
  }),
  focus: (focused?: boolean) => focusRing(theme, focused),
  /** The 20 px radio centred on the title's 23 px first line, however many lines follow. */
  mark: { justifyContent: 'flex-start', paddingTop: theme.space['space-2'] + 2 },
  radio: (on: boolean, soon: boolean) => ({
    width: RADIO,
    height: RADIO,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radius['radius-pill'],
    borderWidth: theme.border['border-width-selected'],
    borderColor: theme.color[on ? 'text-strong' : soon ? 'border-hairline' : 'border-control'],
    backgroundColor: on
      ? theme.color['text-strong']
      : soon
        ? theme.color['surface-sunken']
        : 'transparent',
  }),
  dot: {
    width: DOT,
    height: DOT,
    borderRadius: theme.radius['radius-pill'],
    backgroundColor: theme.color['surface-panel'],
  },
  /** The hairline runs from where the words start, as the comp's lists do. */
  words: (first: boolean) => ({
    flex: 1,
    minWidth: 0,
    paddingVertical: theme.space['space-2'],
    borderTopWidth: first ? 0 : theme.border['border-width-hairline'],
    borderTopColor: theme.color['border-hairline'],
  }),
  under: { alignItems: 'flex-start', paddingTop: theme.space['space-1'] },
  /** The comp's `.way-mark`: a pill on the well, a strong hairline ring, ink-2 words. */
  pill: {
    paddingHorizontal: theme.space['space-2'],
    borderRadius: theme.radius['radius-pill'],
    borderWidth: theme.border['border-width-hairline'],
    borderColor: theme.color['border-default'],
    backgroundColor: theme.color['surface-sunken'],
  },
}));
