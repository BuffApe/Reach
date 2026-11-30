import { Chip, focusRing, Icon, type IconName, Text } from '@buffcore/ui';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

/** One choice: its words, a second line when it needs one, and a glyph for a way in. */
export interface Choice {
  id: string;
  label: string;
  sub?: string;
  /** A way in's glyph (a spreadsheet, Stripe), on a sunken tile; a pick-one draws its radio instead. */
  icon?: IconName;
}

/**
 * What a tap does. `pick` chooses one and keeps it (an ink radio). `go` opens the way the row names
 * (its glyph on a tile, a chevron at the end). `do` acts at once and closes (snooze until Monday).
 */
export type ChoiceTap = 'pick' | 'go' | 'do';

export interface ChoiceRowsProps {
  /** Names the group for screen readers. */
  label: string;
  options: readonly Choice[];
  selected?: string;
  onSelect?: (id: string) => void;
  /** `pick` when left out. */
  tap?: ChoiceTap;
  /**
   * Two columns of one-line choices (a reminder's dates, Send later's hours), each cut to one line,
   * so a short date never breaks in two. One column when left out.
   */
  columns?: 1 | 2;
}

interface PressState {
  pressed: boolean;
  hovered?: boolean;
  focused?: boolean;
}

/** The ring a 20 px radio draws in (there is no token for it). */
const RADIO = 20;
const DOT = 8;

/**
 * Pick one, as rows inside the card or sheet that holds them (look C, `phone-domain.png`): an ink
 * radio on the first line, the words, and a hairline between rows. The chosen one is ink, never the
 * accent, so the screen's one primary keeps it. It stands in for BuffCore's `OptionList` and
 * `BigChoice` until they draw selection in something other than the brand (SYS-02).
 */
export function ChoiceRows(p: ChoiceRowsProps) {
  const tap = p.tap ?? 'pick';
  const two = p.columns === 2;
  return (
    <View
      role={tap === 'pick' ? 'radiogroup' : 'group'}
      accessibilityLabel={p.label}
      style={two ? styles.grid : undefined}
    >
      {p.options.map((o, i) => {
        const on = tap === 'pick' && o.id === p.selected;
        return (
          <Pressable
            key={o.id}
            role={tap === 'pick' ? 'radio' : 'button'}
            aria-checked={tap === 'pick' ? on : undefined}
            accessibilityLabel={o.sub && tap === 'go' ? `${o.label}, ${o.sub}` : o.label}
            onPress={() => p.onSelect?.(o.id)}
            style={(s: PressState) => [
              styles.row(s.pressed, Boolean(s.hovered)),
              two ? styles.cell(i % 2 === 0) : undefined,
              styles.focus(s.focused),
            ]}
          >
            {tap === 'pick' ? (
              <View style={styles.mark}>
                <View style={styles.radio(on)}>{on ? <View style={styles.dot} /> : null}</View>
              </View>
            ) : o.icon ? (
              <View style={styles.side}>
                <View style={styles.tile}>
                  <Icon name={o.icon} size="md" color="text-body" />
                </View>
              </View>
            ) : null}
            <View style={styles.words(two ? i < 2 : i === 0, tap === 'go')}>
              <View style={styles.grow}>
                <Text
                  weight={on || tap === 'go' ? 'semibold' : 'regular'}
                  color="text-strong"
                  numberOfLines={two ? 1 : undefined}
                >
                  {o.label}
                </Text>
                {o.sub ? (
                  <Text variant="body-sm" color="text-muted">
                    {o.sub}
                  </Text>
                ) : null}
              </View>
              {tap === 'go' ? <Icon name="chevron-right" size="sm" color="text-muted" /> : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * Pick one of a few contents (a template, a line, a topic, an amount) as FilterBar's chips: the
 * chosen one is solid ink with an ink check, never the accent, and its second line, if it has one,
 * shows under the chips. With `tap="do"` a chip acts at once and none stays chosen. `md` when the
 * choice is the screen's one question (how much money to add).
 */
export function ChoiceChips(p: ChoiceRowsProps & { size?: 'sm' | 'md' }) {
  const pick = (p.tap ?? 'pick') === 'pick';
  const chosen = pick ? p.options.find((o) => o.id === p.selected) : undefined;
  return (
    <View style={styles.box}>
      <View role={pick ? 'radiogroup' : 'group'} accessibilityLabel={p.label} style={styles.chips}>
        {p.options.map((o) => {
          const on = o.id === chosen?.id;
          return (
            <Pressable
              key={o.id}
              role={pick ? 'radio' : 'button'}
              aria-checked={pick ? on : undefined}
              accessibilityLabel={o.label}
              onPress={() => p.onSelect?.(o.id)}
              style={(s: PressState) => [styles.tap, styles.focus(s.focused)]}
            >
              <Chip tone="neutral" solid={on} icon={on ? 'check' : undefined} size={p.size ?? 'sm'}>
                {o.label}
              </Chip>
            </Pressable>
          );
        })}
      </View>
      {chosen?.sub ? (
        <Text variant="body-sm" color="text-muted">
          {chosen.sub}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create((theme) => {
  /** A row's first line sits in the middle of a 44 px band: one line fills it exactly. */
  const pad = (theme.size.target - theme.lineHeight['line-height-body']) / 2;
  return {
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
    /** The radio in the middle of the first line, however many lines follow (START-10). */
    mark: { height: theme.size.target, justifyContent: 'center' },
    radio: (on: boolean) => ({
      width: RADIO,
      height: RADIO,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: theme.radius['radius-pill'],
      borderWidth: theme.border['border-width-selected'],
      borderColor: theme.color[on ? 'text-strong' : 'border-control'],
      backgroundColor: on ? theme.color['text-strong'] : 'transparent',
    }),
    dot: {
      width: DOT,
      height: DOT,
      borderRadius: theme.radius['radius-pill'],
      backgroundColor: theme.color['surface-panel'],
    },
    /** A way in's glyph sits in the middle of its row, on a quiet tile (never a cream one). */
    side: { justifyContent: 'center', paddingVertical: theme.space['space-2'] },
    tile: {
      width: theme.size['control-sm'],
      height: theme.size['control-sm'],
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: theme.radius['radius-control'],
      backgroundColor: theme.color['surface-sunken'],
    },
    /** The hairline runs from where the words start, as the comp's lists do. */
    words: (first: boolean, go: boolean) => ({
      flex: 1,
      minWidth: 0,
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.space['space-2'],
      paddingVertical: go ? theme.space['space-3'] : pad,
      borderTopWidth: first ? 0 : theme.border['border-width-hairline'],
      borderTopColor: theme.color['border-hairline'],
    }),
    grow: { flex: 1, minWidth: 0 },
    /** Two columns: each cell half the width, the first column's hairline stopping short of the second's. */
    grid: { flexDirection: 'row', flexWrap: 'wrap' },
    cell: (start: boolean) => ({
      width: '50%',
      minWidth: 0,
      paddingEnd: start ? theme.space['space-3'] : 0,
    }),
    box: { gap: theme.space['space-2'] },
    chips: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      columnGap: theme.space['space-2'],
    },
    /** The chip looks small; its tap area is as tall as every other target. */
    tap: {
      minWidth: theme.size.target,
      minHeight: theme.size.target,
      alignItems: 'center',
      justifyContent: 'center',
    },
  };
});
