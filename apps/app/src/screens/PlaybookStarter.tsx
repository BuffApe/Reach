import { Button, Icon, Text } from '@buffcore/ui';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Card } from '../../../../design/components/Card.tsx';
import { Figure } from '../../../../design/components/Figure.tsx';
import { Head } from './PlaybookFold.tsx';

/** One thing a starter covers: a kind of mail and its dial, or one of the gate's checks. */
export interface StarterRow {
  id: string;
  /** What it covers ("Spam and machines’ mail"). */
  label: string;
  /** How it stands, in words ("Alone: filed by itself", "The law: always on"). */
  value: string;
  /** It can't be turned off (the law's, or Reach's): drawn with a lock. */
  fixed?: boolean;
  /** The one row she may change here: its button. */
  onChange?: () => void;
}

/**
 * A starter playbook's own part (C-082): what it did, why it isn't running when it isn't, what it
 * covers row by row, and the one place to change it, or who changes it.
 */
export interface PlaybookStarterProps {
  /** What it did ("This week", "18 sorted · 12 drafts"), or that nothing has come yet. */
  did: { title: string; line?: string; help: string };
  /** It isn't running: why, by whom and since when. */
  off?: { title: string; body: string };
  /** The rows' heading ("How much it does", "What it checks"). */
  title: string;
  rows: readonly StarterRow[];
  /** The words on a changeable row's button. */
  changeLabel?: string;
  /** The one place to change it all ("Change how much it does"). */
  action?: { label: string; onPress: () => void };
  /** For someone who can't change it: who does. */
  only?: string;
}

/** It isn't running: a glyph and its words, never a tinted box. */
function OffLine({ off }: { off: { title: string; body: string } }) {
  return (
    <View style={styles.line}>
      <Icon name="pause" size="md" color="attention-ink" />
      <View style={styles.text}>
        <Text weight="semibold" color="text-strong">
          {off.title}
        </Text>
        <Text variant="body-sm" color="text-muted">
          {off.body}
        </Text>
      </View>
    </View>
  );
}

function Row({ r, first, change }: { r: StarterRow; first: boolean; change?: string }) {
  return (
    <View style={styles.row(first)}>
      <View style={styles.text}>
        <Text color="text-body">{r.label}</Text>
        <View style={styles.value}>
          {r.fixed ? <Icon name="lock" size="sm" color="text-muted" /> : null}
          <Text variant="caption" color="text-muted">
            {r.value}
          </Text>
        </View>
      </View>
      {r.onChange && change ? (
        <Button size="sm" variant="ghost" onPress={r.onChange}>
          {change}
        </Button>
      ) : null}
    </View>
  );
}

/** The rows: in one card on a phone; between hairlines in a desk pane, which is already a card. */
function Rows({ desk, children }: { desk: boolean; children: ReactNode }) {
  return desk ? <View>{children}</View> : <Card flush>{children}</Card>;
}

export function PlaybookStarter({ s, desk = false }: { s: PlaybookStarterProps; desk?: boolean }) {
  return (
    <>
      {s.off ? <OffLine off={s.off} /> : null}
      <View style={styles.did}>
        <Head desk={desk}>{s.did.title}</Head>
        {s.did.line ? <Figure tone="strong">{s.did.line}</Figure> : null}
        <Text variant="body-sm" color="text-muted">
          {s.did.help}
        </Text>
      </View>
      <Head desk={desk}>{s.title}</Head>
      <Rows desk={desk}>
        {s.rows.map((r, i) => (
          <Row key={r.id} r={r} first={i === 0} change={s.changeLabel} />
        ))}
      </Rows>
      {s.action ? (
        <View style={styles.action}>
          <Button size="md" variant="secondary" onPress={s.action.onPress}>
            {s.action.label}
          </Button>
        </View>
      ) : null}
      {s.only ? (
        <Text variant="body-sm" color="text-muted">
          {s.only}
        </Text>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create((theme) => ({
  line: { flexDirection: 'row', alignItems: 'flex-start', gap: theme.space['space-3'] },
  text: { flex: 1, minWidth: 0, gap: theme.space['space-1'] },
  did: { gap: theme.space['space-1'] },
  value: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-1'] },
  action: { alignItems: 'flex-start' },
  row: (first: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space['space-2'],
    paddingVertical: theme.space['space-3'],
    paddingStart: theme.space['space-4'],
    paddingEnd: theme.space['space-2'],
    borderTopWidth: first ? 0 : theme.border['border-width-hairline'],
    borderTopColor: theme.color['border-hairline'],
  }),
}));
