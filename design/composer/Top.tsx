import { focusRing, Icon, Text } from '@buffcore/ui';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Face } from '../components/Face.tsx';
import { reachShadow } from '../reach-tokens.ts';
import type { ComposerEnd, ComposerMode, ComposerProps } from './types.ts';

const MODES: readonly ComposerMode[] = ['reply', 'note'];

/** Under this width the line says "Cc" for Cc and Bcc, so From and To keep their names whole. */
const ROOMY = 520;

/**
 * The top of the composer: Reply and Note, then one line with From and To (not for a note), with
 * Cc and Bcc at its end when the mail can take them. The line sits beside the tabs when it fits,
 * else on a row of its own, at the end; a name is never cut, as To goes whole to the next line. `short` (a phone's sheet), or a narrow composer:
 * "Cc" for Cc and Bcc.
 */
export function Top(p: ComposerProps & { locked: boolean; short?: boolean }) {
  const [width, setWidth] = useState(ROOMY);
  const route = p.mode !== 'note' && (p.from || p.to);
  if (!p.onMode && !route) return null;
  const short = Boolean(p.short) || width < ROOMY;
  return (
    <View style={styles.top} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {p.onMode ? (
        <View role="tablist" style={styles.seg}>
          {MODES.map((m) => (
            <Pressable
              key={m}
              role="tab"
              aria-selected={p.mode === m}
              disabled={p.locked}
              onPress={() => p.onMode?.(m)}
              style={(s: { pressed: boolean; focused?: boolean }) => [
                styles.tap,
                styles.focus(s.focused),
              ]}
            >
              {/* Drawn at 28 px, as look C's tabs are, in a 44 px tap (SYS-08). */}
              <View style={styles.tab(p.mode === m)}>
                <Text
                  variant="caption"
                  weight="semibold"
                  color={p.mode === m ? 'text-strong' : 'text-muted'}
                >
                  {p.words[m]}
                </Text>
              </View>
            </Pressable>
          ))}
        </View>
      ) : null}
      {route ? (
        <View style={styles.route}>
          {/* The address is short and stays whole; who it goes to wraps first. */}
          {p.from ? <End word={p.words.from} end={p.from} onPress={p.onFrom} whole /> : null}
          {p.to ? <End word={p.words.to} end={p.to} onPress={p.onTo} /> : null}
          {p.onCopies ? <Copies {...p} short={short} /> : null}
        </View>
      ) : null}
    </View>
  );
}

/** "Cc and Bcc" at the end of the line ("Cc" when short); once someone is copied, who. A tap opens them. */
function Copies(p: ComposerProps & { locked: boolean; short?: boolean }) {
  const all = p.copied ?? p.words.copies ?? '';
  const words = p.copied ?? (p.short ? p.words.copiesShort : undefined) ?? all;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={all}
      disabled={p.locked}
      onPress={p.onCopies}
      style={(s: { pressed: boolean; focused?: boolean }) => [
        styles.copies,
        styles.focus(s.focused),
      ]}
    >
      <View style={styles.shrink}>
        <Text
          variant="caption"
          weight="semibold"
          color={p.copied ? 'text-strong' : 'text-muted'}
          numberOfLines={1}
        >
          {words}
        </Text>
      </View>
    </Pressable>
  );
}

/** "From" or "To", a face and a word; a tap changes it. */
function End({
  word,
  end,
  onPress,
  whole,
}: {
  word: string;
  end: ComposerEnd;
  onPress?: () => void;
  whole?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${word} ${end.label}`}
      disabled={!onPress}
      onPress={onPress}
      style={(s: { pressed: boolean; focused?: boolean }) => [
        styles.end(Boolean(whole)),
        styles.focus(s.focused),
      ]}
    >
      <Text variant="caption" color="text-muted">
        {word}
      </Text>
      {end.person ? <Face {...end.person} badge={end.badge} size={20} /> : null}
      <View style={styles.shrink}>
        <Text variant="label" weight="semibold" color="text-strong" numberOfLines={1}>
          {end.label}
        </Text>
      </View>
      {onPress ? <Icon name="chevron-down" size="sm" color="text-muted" /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create((theme) => ({
  /** The tabs, then the From and To line: beside them when it fits, else whole on its own row. */
  top: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: theme.space['space-2'],
  },
  /** Look C's well: 2 px around the tabs and between them. */
  seg: {
    flexDirection: 'row',
    flexShrink: 0,
    gap: theme.space['space-1'] / 2,
    padding: theme.space['space-1'] / 2,
    borderRadius: theme.radius['radius-control'],
    backgroundColor: theme.color['surface-sunken'],
  },
  /** The 44 px tap, overhanging the drawn tab above and below so the well stays 32 px tall. */
  tap: {
    justifyContent: 'center',
    minHeight: theme.size.target,
    marginVertical: -theme.space['space-2'],
    borderRadius: theme.radius['radius-sm'],
  },
  tab: (on: boolean) => ({
    justifyContent: 'center',
    // 28 px, look C's tab, centered in the 44 px tap.
    height: theme.size.target - 2 * theme.space['space-2'],
    paddingHorizontal: theme.space['space-3'],
    borderRadius: theme.radius['radius-sm'],
    backgroundColor: on ? theme.color['surface-panel'] : 'transparent',
    boxShadow: on ? reachShadow(theme, 'shadow-raised') : 'none',
  }),
  /**
   * From, To and Cc, at the end: one line when it fits; else To goes whole to the next line, never
   * a name cut and never a divider left alone (so there is none: each end has its word).
   */
  route: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    flexGrow: 1,
    flexShrink: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    columnGap: theme.space['space-3'],
    minWidth: 0,
  },
  /** Its own 44 px tap, even as the phone's short "Cc". */
  copies: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    minWidth: theme.size.target,
    minHeight: theme.size.target,
    paddingHorizontal: theme.space['space-1'],
    borderRadius: theme.radius['radius-control'],
  },
  end: (whole: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space['space-2'],
    flexShrink: whole ? 0 : 1,
    minHeight: theme.size.target,
    minWidth: 0,
    paddingHorizontal: theme.space['space-1'],
    borderRadius: theme.radius['radius-control'],
  }),
  shrink: { flexShrink: 1, minWidth: 0 },
  focus: (focused?: boolean) => focusRing(theme, focused),
}));
