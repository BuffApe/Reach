import { focusRing, Icon, TextField, useTheme } from '@buffcore/ui';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { extrasOf } from './extras.ts';
import { Files } from './Files.tsx';
import { type FootProps, QuietLine } from './Foot.tsx';
import { More } from './More.tsx';
import { Top } from './Top.tsx';

/** About how many characters one line of the phone's field holds, between "+" and Send in the pill. */
const PER_LINE = 30;
/** The most lines the field grows to before it scrolls: an AI draft put in her reply fits whole. */
const MOST_LINES = 9;

const linesAt = (body: string) =>
  body.split('\n').reduce((n, para) => n + Math.max(1, Math.ceil(para.length / PER_LINE)), 0);

/**
 * The field grows with what she writes (or, empty, with its hint), from one line to nine. As soon
 * as the words wrap it takes two, so her second line is never cut (INBOX-02).
 */
export function rowsFor(body: string): number {
  const lines = body.trim() === '' ? 1 : linesAt(body);
  return lines === 1 ? 1 : Math.min(MOST_LINES, lines);
}

/** Send at the pill's end: a round arrow drawn at 32 in a 44 px tap, the one primary (look C). */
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
 * The composer docked on a phone's bottom edge (look C's phone thread): a sheet with radius 16 at
 * the top, in three rows. Reply and Note share the first with From; the second is the pill, with
 * "+" at its start, the field, and a round Send at its end; the quiet line (the checks and the
 * cost, or how it went) is the third. The pill grows as she writes, "+" and Send at its foot, and
 * the sheet sits above the home indicator.
 */
export function Docked(p: FootProps) {
  const theme = useTheme();
  const lines = rowsFor(p.body || p.bodyHint);
  // One line still answers a thumb: the field is never under the touch target, its padding inside.
  const one =
    (theme.size.target - 2 * theme.space['space-2']) / theme.lineHeight['line-height-body'];
  return (
    <View style={styles.sheet(p.mode === 'note')}>
      <Top {...p} short />
      <View style={styles.pill(extrasOf(p).length === 0)}>
        <More {...p} />
        <View style={styles.fill}>
          {/* The field's own label is left empty: the hint in it says what it is, and is read aloud. */}
          <TextField
            label=""
            value={p.body}
            onChange={p.onBody}
            placeholder={p.bodyHint}
            multiline
            rows={lines > 1 ? lines : one}
            // Quiet inside the pill: the pill is the field's edge, so "+" and Send sit in it.
            variant="quiet"
            disabled={p.locked}
          />
        </View>
        <RoundSend {...p} />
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
    paddingBottom: theme.space['space-2'] + rt.insets.bottom,
    paddingHorizontal: theme.space['space-4'],
    borderTopStartRadius: theme.radius['radius-overlay'],
    borderTopEndRadius: theme.radius['radius-overlay'],
    borderTopWidth: note ? theme.border['border-width-hairline'] : 0,
    borderTopColor: note ? theme.tokens['note-edge'] : 'transparent',
    backgroundColor: note ? theme.tokens.note : theme.color['surface-panel'],
    boxShadow: theme.shadow['shadow-panel'],
  }),
  /**
   * The field's edge, on the quiet field's own ground: round while it is one line, and its corners
   * never reach the words once it grows, since "+" and Send hold the start and the end.
   */
  pill: (bare: boolean) => ({
    flexDirection: 'row',
    alignItems: 'flex-end',
    // With no "+" before it (a note), the field keeps its corners inside the pill's.
    paddingStart: bare ? theme.space['space-3'] : 0,
    borderRadius: theme.size.target / 2,
    borderWidth: theme.border['border-width-hairline'],
    borderColor: theme.color['border-control'],
    backgroundColor: theme.color['surface-sunken'],
  }),
  fill: { flex: 1, minWidth: 0 },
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
