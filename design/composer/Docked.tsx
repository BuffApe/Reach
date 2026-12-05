import { focusRing, Icon } from '@buffcore/ui';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { WritingField } from '../components/WritingField.tsx';
import { extrasOf } from './extras.ts';
import { Files } from './Files.tsx';
import { type FootProps, QuietLine } from './Foot.tsx';
import { More } from './More.tsx';
import { Top } from './Top.tsx';

/** Send at the box's end: a round arrow drawn at 32 in a 44 px tap, the one primary (look C). */
function RoundSend(p: FootProps) {
  const off = p.locked || Boolean(p.held) || p.body.trim() === '';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={p.busy ? p.words.sending : p.words.send}
      accessibilityState={{ disabled: off, busy: p.busy }}
      disabled={off}
      onPress={p.onSend}
      style={(s: { pressed: boolean; focused?: boolean }) => [styles.tap, styles.focus(s.focused)]}
    >
      <View style={styles.round(off)}>
        {/* BuffCore has no arrow-up: the arrow that points to the end, turned to point up. */}
        <View style={styles.up}>
          <Icon
            name={p.busy ? 'loader-circle' : 'arrow-right'}
            size="sm"
            color={off ? 'text-muted' : 'brand-on-solid'}
            mirror={false}
          />
        </View>
      </View>
    </Pressable>
  );
}

/**
 * The field's box: the quiet field and a round Send at its end, both at its foot. The field's own
 * ring is clipped inside it, so focus rings the whole box, as one place to write.
 */
function Box(p: FootProps) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={[styles.box, styles.ring(focused)]}>
      <View style={styles.field} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}>
        {/* The field's own label is left empty: the hint in it says what it is, and is read aloud. */}
        <WritingField
          label=""
          value={p.body}
          onChange={p.onBody}
          placeholder={p.bodyHint}
          quiet
          minLines={2}
          maxLines={8}
          disabled={p.locked}
        />
      </View>
      <RoundSend {...p} />
    </View>
  );
}

/**
 * The composer docked on a phone's bottom edge (look C's phone thread): a sheet with radius 16 at
 * the top, in three rows. Reply and Note share the first with From. The second is the field's box,
 * with "+" just outside it at its start, on the field's last line (as Messages), so her words
 * start at the field's own padding in a reply as in a note; the box holds a round Send at its end.
 * The field rests at two lines, its hint on the first, so it reads as a place to write, and grows
 * with her words to eight (C-134). The quiet line (the checks and the cost, or how it went) is the
 * third. The sheet sits above the home indicator, or right on the keyboard while it is up.
 */
export function Docked(p: FootProps) {
  return (
    <View style={styles.sheet(p.mode === 'note')}>
      <Top {...p} short />
      <View style={styles.row}>
        {extrasOf(p).length > 0 ? (
          <View style={styles.more}>
            <More {...p} />
          </View>
        ) : null}
        <Box {...p} />
      </View>
      <Files {...p} />
      <QuietLine {...p} />
    </View>
  );
}

const styles = StyleSheet.create((theme, rt) => ({
  /** Three rows close together: each is already a 44 px target, so the gaps stay small. */
  sheet: (note: boolean) => ({
    gap: theme.space['space-1'],
    paddingTop: theme.space['space-2'],
    // Above the home indicator: the bottom inset, then the sheet's own space (SYS-13, INBOX-22).
    // While the keyboard is up it covers the indicator, so the quiet line sits right on it.
    paddingBottom: theme.space['space-2'] + (rt.insets.ime > 0 ? 0 : rt.insets.bottom),
    paddingHorizontal: theme.space['space-4'],
    borderTopStartRadius: theme.radius['radius-overlay'],
    borderTopEndRadius: theme.radius['radius-overlay'],
    borderTopWidth: note ? theme.border['border-width-hairline'] : 0,
    borderTopColor: note ? theme.tokens['note-edge'] : 'transparent',
    backgroundColor: note ? theme.tokens.note : theme.color['surface-panel'],
    boxShadow: theme.shadow['shadow-panel'],
  }),
  /** "+" and the box share their foot, so "+" sits on the field's last line. */
  row: { flexDirection: 'row', alignItems: 'flex-end' },
  /** "+" reaches into the gutter, so its glyph lines up with the rows above and below it. */
  more: { marginStart: -theme.space['space-3'] },
  /** The field's edge, on the quiet field's own ground, round at its ends. */
  box: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'flex-end',
    borderRadius: theme.size.target / 2,
    borderWidth: theme.border['border-width-hairline'],
    borderColor: theme.color['border-control'],
    backgroundColor: theme.color['surface-sunken'],
  },
  /** The box's ring while she writes in it, as the quiet field draws its own. */
  ring: (focused: boolean) => ({
    outlineStyle: 'solid',
    outlineWidth: focused ? theme.border['focus-ring-width'] : 0,
    outlineColor: theme.color['focus-ring'],
  }),
  /**
   * The field takes the box's round start, and its end corners are a little rounder than its own,
   * so its fill and its own ring stay inside: the box's ring is the one that shows.
   */
  field: {
    flex: 1,
    minWidth: 0,
    overflow: 'hidden',
    borderTopStartRadius: theme.size.target / 2 - theme.border['border-width-hairline'],
    borderBottomStartRadius: theme.size.target / 2 - theme.border['border-width-hairline'],
    borderTopEndRadius: theme.radius['radius-panel'] + theme.space['space-1'],
    borderBottomEndRadius: theme.radius['radius-panel'] + theme.space['space-1'],
  },
  tap: {
    alignItems: 'center',
    justifyContent: 'center',
    width: theme.size.target,
    height: theme.size.target,
    borderRadius: theme.size.target / 2,
  },
  round: (off: boolean) => ({
    alignItems: 'center',
    justifyContent: 'center',
    width: theme.size.target - 3 * theme.space['space-1'],
    height: theme.size.target - 3 * theme.space['space-1'],
    borderRadius: theme.size.target,
    backgroundColor: off ? theme.color['border-default'] : theme.color['brand-solid'],
  }),
  up: { transform: [{ rotate: '-90deg' }] },
  focus: (focused?: boolean) => focusRing(theme, focused),
}));
