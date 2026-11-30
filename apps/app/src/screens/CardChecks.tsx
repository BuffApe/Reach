import { Button, Icon, Text } from '@buffcore/ui';
import { type ReactNode, useState } from 'react';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import {
  CHECK_LOOK,
  type CheckStatus,
  type GateCheck,
  wordOf,
  worst,
} from '../../../../design/components/GateRow.tsx';
import { useSize } from './size.tsx';

/**
 * A line that opens what is under it: its words, then a chevron at the end. It taps at 44 px and
 * draws at its words' height. Without `onPress` it is the plain line.
 */
export function FoldLine(p: { open: boolean; onPress?: () => void; children: ReactNode }) {
  if (!p.onPress) return <View style={styles.fold}>{p.children}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded: p.open }}
      onPress={p.onPress}
      style={[styles.fold, styles.tap]}
    >
      <View style={styles.grow}>{p.children}</View>
      <Icon name={p.open ? 'chevron-up' : 'chevron-down'} size="sm" color="text-muted" />
    </Pressable>
  );
}

export interface CardChecksProps {
  checks: readonly GateCheck[];
  /** The result in words: all clear ("All 6 checks pass"), needs a look, blocked, waits on someone. */
  words: { clear: string; warning: string; blocked: string; held?: string };
}

const ORDER: Record<CheckStatus, number> = { blocked: 0, held: 1, warning: 2, pass: 3 };

/**
 * The checks on the update's card: one line when all pass, the rest a tap away. A check that needs a
 * look or blocks is always open under it, first, with what it found and the button that fixes it.
 */
export function CardChecks(p: CardChecksProps) {
  const [open, setOpen] = useState(false);
  const result = worst(p.checks);
  const look = CHECK_LOOK[result];
  const sorted = [...p.checks].sort((a, b) => ORDER[a.status] - ORDER[b.status]);
  const passing = sorted.some((c) => c.status === 'pass');
  const shown = sorted.filter((c) => open || c.status !== 'pass');
  return (
    <View>
      <FoldLine open={open} onPress={passing ? () => setOpen(!open) : undefined}>
        <View style={styles.head}>
          <Icon name={look.icon} size="md" color={look.ink} />
          <Text weight="semibold" color={result === 'pass' ? 'text-strong' : look.ink}>
            {wordOf(p.words, result)}
          </Text>
        </View>
      </FoldLine>
      {shown.length > 0 ? (
        <View style={styles.list}>
          {shown.map((c) => (
            <CheckLine key={c.id} {...c} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

/**
 * One check: its glyph and what was checked, what it found under it (`body-sm` on a phone, where a
 * caption is too small to read; SEND-11), and its fix when it has one.
 */
function CheckLine(c: GateCheck) {
  const pass = c.status === 'pass';
  const phone = useSize() === 'phone';
  return (
    <View style={styles.check}>
      <Icon
        name={pass ? 'check' : CHECK_LOOK[c.status].icon}
        size="sm"
        color={CHECK_LOOK[c.status].ink}
      />
      <View style={styles.words}>
        <Text variant="body-sm" weight={pass ? 'regular' : 'semibold'} color="text-strong">
          {c.label}
        </Text>
        {c.detail ? (
          <Text variant={phone ? 'body-sm' : 'caption'} color="text-muted">
            {c.detail}
          </Text>
        ) : null}
        {c.fixLabel ? (
          <View style={styles.fix}>
            <Button size="sm" variant="secondary" onPress={c.onFix}>
              {c.fixLabel}
            </Button>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  fold: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-2'] },
  /** A 44 px tap area around a line drawn at its words' height. */
  tap: { paddingVertical: theme.space['space-3'], marginVertical: -theme.space['space-3'] },
  grow: { flex: 1, minWidth: 0 },
  head: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-2'] },
  list: {
    gap: theme.space['space-2'],
    marginTop: theme.space['space-3'],
    paddingTop: theme.space['space-3'],
    borderTopWidth: theme.border['border-width-hairline'],
    borderTopColor: theme.color['border-hairline'],
    borderStyle: 'dashed',
  },
  check: { flexDirection: 'row', alignItems: 'flex-start', gap: theme.space['space-2'] },
  words: { flex: 1, minWidth: 0, gap: theme.space['space-1'] },
  fix: { alignItems: 'flex-start', paddingTop: theme.space['space-1'] },
}));
