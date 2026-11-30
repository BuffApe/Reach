import { useT } from '@buffcore/i18n/react';
import { Icon, Text } from '@buffcore/ui';
import { type ReactNode, useState } from 'react';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Card } from '../../../../design/components/Card.tsx';
import type { FacePerson } from '../../../../design/components/Face.tsx';
import { Figure } from '../../../../design/components/Figure.tsx';
import type { GateCheck } from '../../../../design/components/GateRow.tsx';
import { FaceStack } from '../../../../design/parts/FaceStack.tsx';
import { CardChecks, FoldLine } from './CardChecks.tsx';

export interface CardSummaryProps {
  /** The first few it goes to, as faces before the count. */
  faces?: readonly FacePerson[];
  /** "287 people": the count alone, so it keeps one line beside the faces. */
  people: string;
  /** The topic it is about ("Product updates"), on a muted line under the count. */
  topic?: string;
  skipped?: string;
  fatigued?: string;
  time: string;
  cost: string;
  /** What it costs in one line, and in full a tap away when there is more to say. */
  money?: { line: string; full?: string };
  /** The checks, until it is decided. */
  checks?: readonly GateCheck[];
  checksWords: { clear: string; warning: string; blocked: string; held?: string };
  onRecipients?: () => void;
  onUnagreed?: () => void;
  onFatigued?: () => void;
}

/**
 * Who, when, the checks and the cost, as one white card of label and value rows (look C): a label at
 * the start of each line, no form, each value one line where it can be. Each count opens the people
 * behind it.
 */
export function CardSummary(p: CardSummaryProps) {
  const t = useT();
  const [full, setFull] = useState(false);
  // Who is skipped for too many emails is said once: in its check while that is open (SEND-10).
  const fatigueOpen = (p.checks ?? []).some((c) => c.id === 'fatigue' && c.status !== 'pass');
  return (
    <Card>
      <Row label={t('app.card.who')} first>
        <Tap onPress={p.onRecipients}>
          <FaceStack faces={p.faces ?? []} />
          <View style={styles.grow}>
            <Text weight="semibold" color="text-strong">
              {p.people}
            </Text>
          </View>
        </Tap>
        {p.topic ? (
          <Text variant="caption" color="text-muted">
            {p.topic}
          </Text>
        ) : null}
        {p.skipped ? <Sub onPress={p.onUnagreed}>{p.skipped}</Sub> : null}
        {p.fatigued && !fatigueOpen ? <Sub onPress={p.onFatigued}>{p.fatigued}</Sub> : null}
      </Row>
      <Row label={t('app.card.when')}>
        <Text>{p.time}</Text>
      </Row>
      {p.checks ? (
        <Row label={t('app.card.checks')}>
          <CardChecks checks={p.checks} words={p.checksWords} />
        </Row>
      ) : null}
      <Row label={t('app.card.cost')}>
        <FoldLine open={full} onPress={p.money?.full ? () => setFull(!full) : undefined}>
          <Figure tone="strong">{p.cost}</Figure>
        </FoldLine>
        {p.money ? (
          <Text variant="body-sm" color="text-muted">
            {full && p.money.full ? p.money.full : p.money.line}
          </Text>
        ) : null}
      </Row>
    </Card>
  );
}

/** One row: its label at the start, its value after, a hairline between rows. */
function Row(p: { label: string; first?: boolean; children: ReactNode }) {
  return (
    <View style={styles.row(Boolean(p.first))}>
      <View style={styles.key}>
        <Text variant="body-sm" color="text-muted">
          {p.label}
        </Text>
      </View>
      <View style={styles.value}>{p.children}</View>
    </View>
  );
}

/** A line that opens the people behind it (a button, no chevron: content, not a settings row). */
function Tap(p: { onPress?: () => void; children: ReactNode }) {
  if (!p.onPress) return <View style={styles.line}>{p.children}</View>;
  return (
    <Pressable accessibilityRole="button" onPress={p.onPress} style={[styles.line, styles.tap]}>
      {p.children}
    </Pressable>
  );
}

/** Who it holds back, and why: a quieter line under the count, with a small chevron when it opens them. */
function Sub(p: { onPress?: () => void; children: string }) {
  return (
    <Tap onPress={p.onPress}>
      <View style={styles.sub}>
        <View style={styles.shrink}>
          <Text variant="body-sm" color="text-muted">
            {p.children}
          </Text>
        </View>
        {p.onPress ? <Icon name="chevron-right" size="sm" color="text-muted" /> : null}
      </View>
    </Tap>
  );
}

const styles = StyleSheet.create((theme) => ({
  /** The card's gap above a hairline, the same below it. */
  row: (first: boolean) => ({
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.space['space-3'],
    paddingTop: first ? 0 : theme.space['space-3'],
    borderTopWidth: first ? 0 : theme.border['border-width-hairline'],
    borderTopColor: theme.color['border-hairline'],
  }),
  /** The labels line up while they fit; a longer word (another language) widens only its own row. */
  key: { minWidth: theme.size['control-xl'], flexShrink: 0 },
  value: { flex: 1, minWidth: 0, gap: theme.space['space-1'] },
  line: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-2'] },
  /** A 44 px tap area around a line drawn at its words' height. */
  tap: { paddingVertical: theme.space['space-3'], marginVertical: -theme.space['space-3'] },
  grow: { flex: 1, minWidth: 0 },
  /** The words, then the chevron right after them (not at the row's end): it belongs to the line. */
  sub: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space['space-1'],
  },
  shrink: { flexShrink: 1, minWidth: 0 },
}));
