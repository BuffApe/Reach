import type { ColorToken } from '@buffcore/tokens';
import { Button, Icon, type IconName, Text } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { OfflineGlyph } from '../parts/OfflineGlyph.tsx';
import { Card } from './Card.tsx';

/** Where something stands: it failed, the phone is offline, it waits, money runs low, it's done, or on its way. */
export type StateTone = 'error' | 'offline' | 'held' | 'low' | 'done' | 'waiting';

/** Each tone's glyph and ink. Status is a glyph and a word, never a tinted box. */
export const STATE_LOOK: Record<StateTone, { icon: IconName | 'wifi-off'; ink: ColorToken }> = {
  error: { icon: 'circle-alert', ink: 'error-ink' },
  offline: { icon: 'wifi-off', ink: 'text-muted' },
  held: { icon: 'pause', ink: 'attention-ink' },
  low: { icon: 'triangle-alert', ink: 'attention-ink' },
  done: { icon: 'circle-check', ink: 'success-ink' },
  waiting: { icon: 'clock', ink: 'text-muted' },
};

export interface StateLineProps {
  tone: StateTone;
  /** What happened, in a few words ("That didn’t load", "Sending is paused"). */
  title: string;
  /** One muted line: what it means, or what happens next. */
  body?: string;
  /** The muted line is a value to keep whole on one line (an address), cut at its end. */
  oneLine?: boolean;
  /** One quiet next step under the words ("Try again", "See why"): a ghost button at the text's start. */
  action?: { label: string; onPress?: () => void };
  /** A glyph of its own when the tone's doesn't say it (a loader while Stripe opens). */
  icon?: IconName;
}

/**
 * Where something stands, as one calm line (polish PC-03): a 20 px glyph in its ink, a semibold
 * line, one muted line, and an optional ghost next step under them. No fill and no border: it
 * takes the place of BuffCore's tinted `Banner` for errors, offline, holds, low money and done.
 */
export function StateLine(p: StateLineProps) {
  const look = STATE_LOOK[p.tone];
  const icon = p.icon ?? look.icon;
  return (
    <View style={styles.line} role={p.tone === 'error' ? 'alert' : undefined}>
      <View style={styles.glyph}>
        {icon === 'wifi-off' ? (
          <OfflineGlyph color={look.ink} />
        ) : (
          <Icon name={icon} size="md" color={look.ink} />
        )}
      </View>
      <View style={styles.words}>
        <Text weight="semibold" color="text-strong">
          {p.title}
        </Text>
        {p.body ? (
          <Text variant="body-sm" color="text-muted" numberOfLines={p.oneLine ? 1 : undefined}>
            {p.body}
          </Text>
        ) : null}
        {p.action ? (
          <View style={styles.action}>
            <Button size="sm" variant="ghost" onPress={p.action.onPress}>
              {p.action.label}
            </Button>
          </View>
        ) : null}
      </View>
    </View>
  );
}

type Width = `${number}%`;

/** Three rows, each a long bar over a short one, so no two neighbours look alike. */
const BARS: readonly { key: string; long: Width; short: Width }[] = [
  { key: 'a', long: '64%', short: '40%' },
  { key: 'b', long: '78%', short: '52%' },
  { key: 'c', long: '56%', short: '34%' },
];

/**
 * Loading, in place of the content: three rows of quiet bars where the rows will be, never a box of
 * words. On the canvas they sit in a `Card` (`card`); in a white pane or a card, on it. Read aloud,
 * it is one busy region with its label ("One moment"). It doesn't pulse: the replying dots are the
 * one loop.
 */
export function StateRows({ label, card = false }: { label: string; card?: boolean }) {
  const rows = (
    <View role="progressbar" aria-label={label} aria-busy style={styles.rows}>
      {BARS.map((r) => (
        <View key={r.key} style={styles.row}>
          <View style={styles.bar('space-3', r.long)} />
          <View style={styles.bar('space-2', r.short)} />
        </View>
      ))}
    </View>
  );
  return card ? <Card>{rows}</Card> : rows;
}

const styles = StyleSheet.create((theme) => ({
  line: { flexDirection: 'row', alignItems: 'flex-start', gap: theme.space['space-3'] },
  /** As tall as the title's first line, so the glyph sits on it. */
  glyph: { height: theme.lineHeight['line-height-body'], justifyContent: 'center' },
  words: { flex: 1, minWidth: 0, gap: theme.space['space-1'] },
  /** A ghost button's word keeps the text's start edge; its 44 px tap reaches past it. */
  action: { alignItems: 'flex-start', marginStart: -theme.space['space-3'] },
  rows: { gap: theme.space['space-4'], paddingVertical: theme.space['space-1'] },
  row: { gap: theme.space['space-2'] },
  bar: (height: 'space-2' | 'space-3', width: Width) => ({
    height: theme.space[height],
    width,
    borderRadius: theme.radius['radius-control'],
    backgroundColor: theme.color['surface-sunken'],
  }),
}));
