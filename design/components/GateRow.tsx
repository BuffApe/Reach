import type { ColorToken } from '@buffcore/tokens';
import { Button, Icon, type IconName, Text } from '@buffcore/ui';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Sep } from '../parts/Sep.tsx';
import { Figure } from './Figure.tsx';

/**
 * How a check came out. `held` waits on someone else (a pause, the Owner's money): it stops the
 * send without asking her to fix what she can't.
 */
export type CheckStatus = 'pass' | 'warning' | 'held' | 'blocked';

export interface GateCheck {
  id: string;
  /** What was checked ("Quiet hours", "Unsubscribe link"). */
  label: string;
  status: CheckStatus;
  /** Why, in plain words, when it is not a pass. */
  detail?: string;
  /** The button that fixes it ("Add the link"). */
  fixLabel?: string;
  onFix?: () => void;
}

/** The words of the row, through the caller's `t()`. */
export interface GateWords {
  /** "All checks pass". */
  clear: string;
  warning: string;
  blocked: string;
  /** "Waits for Reach’s team": a check that waits on someone else. */
  held?: string;
  checking: string;
  /** Said when the balance does not cover the cost. */
  notEnough: string;
  topUp: string;
}

export interface GateRowProps {
  /** Who it reaches ("287 of 300 people"), formatted by the caller. */
  reached: string;
  /** Who it skips and why ("13 haven't agreed"). */
  skipped?: string;
  /** What it costs, formatted with `Intl`. */
  cost: string;
  checks: readonly GateCheck[];
  /** The checks are running. */
  checking?: boolean;
  /** The balance does not cover the cost. */
  notEnough?: boolean;
  onTopUp?: () => void;
  words: GateWords;
}

/** Each result as a glyph and an ink: status is a glyph and a word, never a tinted box. */
export const CHECK_LOOK: Record<CheckStatus, { icon: IconName; ink: ColorToken }> = {
  pass: { icon: 'circle-check', ink: 'success-solid' },
  warning: { icon: 'triangle-alert', ink: 'attention-ink' },
  held: { icon: 'pause', ink: 'attention-ink' },
  blocked: { icon: 'circle-alert', ink: 'error-ink' },
};

/** The worst result among the checks: one to fix, then one that waits, then one to look at. */
export function worst(checks: readonly GateCheck[]): CheckStatus {
  for (const s of ['blocked', 'held', 'warning'] as const) {
    if (checks.some((c) => c.status === s)) return s;
  }
  return 'pass';
}

/** The words of a result. One that waits says on whom, or else, like a block, that it can't go. */
export function wordOf(
  w: { clear: string; warning: string; blocked: string; held?: string },
  result: CheckStatus,
): string {
  if (result === 'pass') return w.clear;
  if (result === 'held') return w.held ?? w.blocked;
  return w[result];
}

/**
 * What the gate found, before sending: one quiet line when all is clear (the result, who it
 * reaches, who it skips, the cost). A warning or a block opens it to one line per check that needs
 * a look, each with its fix; it is never five lines when nothing is wrong. A balance that doesn't
 * cover the cost heads it as a warning, never under a green "All checks pass" (SEND-20).
 */
export function GateRow(p: GateRowProps) {
  const found = worst(p.checks);
  const result = p.notEnough && found === 'pass' ? 'warning' : found;
  const word = p.checking ? p.words.checking : wordOf(p.words, result);
  const open = p.checking ? [] : p.checks.filter((c) => c.status !== 'pass');
  return (
    <View style={styles.box}>
      <View style={styles.line}>
        <View style={styles.item}>
          <Icon
            name={p.checking ? 'loader-circle' : CHECK_LOOK[result].icon}
            size="sm"
            color={p.checking ? 'text-muted' : CHECK_LOOK[result].ink}
          />
          <Text
            variant="caption"
            weight="semibold"
            color={p.checking || result === 'pass' ? 'text-body' : CHECK_LOOK[result].ink}
          >
            {word}
          </Text>
        </View>
        <Part>
          <Text variant="caption" color="text-muted">
            {p.reached}
          </Text>
        </Part>
        {p.skipped ? (
          <Part>
            <Text variant="caption" color="text-muted">
              {p.skipped}
            </Text>
          </Part>
        ) : null}
        <Part>
          <Figure tone="muted" size="sm">
            {p.cost}
          </Figure>
        </Part>
      </View>
      {p.notEnough ? (
        <CheckLine
          id="balance"
          status="warning"
          label={p.words.notEnough}
          fixLabel={p.words.topUp}
          onFix={p.onTopUp}
        />
      ) : null}
      {open.map((c) => (
        <CheckLine key={c.id} {...c} />
      ))}
    </View>
  );
}

/** One part of the line, its dot held to it: a wrapped line never ends in a lone "·" (SEND-20). */
function Part({ children }: { children: ReactNode }) {
  return (
    <View style={styles.item}>
      <Sep />
      {children}
    </View>
  );
}

/**
 * One check that needs a look, drawn as the update card's checks are (SEND-20): its glyph, what was
 * checked, why under it, and the button that fixes it under the words. No well, no box.
 */
function CheckLine(c: GateCheck) {
  return (
    <View style={styles.check}>
      <Icon name={CHECK_LOOK[c.status].icon} size="sm" color={CHECK_LOOK[c.status].ink} />
      <View style={styles.grow}>
        <Text variant="body-sm" weight="semibold" color="text-strong">
          {c.label}
        </Text>
        {c.detail ? (
          <Text variant="caption" color="text-muted">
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
  box: { gap: theme.space['space-2'] },
  line: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: theme.space['space-2'],
    rowGap: theme.space['space-1'],
  },
  /** A part and its dot never break apart. */
  item: {
    flexDirection: 'row',
    flexWrap: 'nowrap',
    alignItems: 'center',
    columnGap: theme.space['space-2'],
  },
  check: { flexDirection: 'row', alignItems: 'flex-start', gap: theme.space['space-2'] },
  grow: { flex: 1, minWidth: 0, gap: theme.space['space-1'] },
  fix: { alignItems: 'flex-start', paddingTop: theme.space['space-1'] },
}));
