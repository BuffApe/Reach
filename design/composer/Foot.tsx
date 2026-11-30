import type { ColorToken } from '@buffcore/tokens';
import { Button, Icon, IconButton, type IconName, Text } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Figure } from '../components/Figure.tsx';
import { CHECK_LOOK } from '../components/GateRow.tsx';
import { Key } from '../parts/Key.tsx';
import { Sep } from '../parts/Sep.tsx';
import { extrasOf } from './extras.ts';
import type { ComposerProps } from './types.ts';

export type FootProps = ComposerProps & { locked: boolean; busy: boolean };

/** The foot: one quiet line at the start, then attach, send later, remind me and Send at the end. */
export function Foot(p: FootProps) {
  return (
    <View style={styles.foot}>
      <QuietLine {...p} />
      <View style={styles.actions}>
        {extrasOf(p).map((x) => (
          <IconButton
            key={x.key}
            icon={x.icon}
            label={x.label}
            size="sm"
            variant={p.open === x.key ? 'secondary' : undefined}
            disabled={p.locked}
            onPress={x.onPress}
          />
        ))}
        <Send {...p} />
      </View>
    </View>
  );
}

/** Send, the one primary: it waits while it goes, while a file holds it, or with nothing written. */
function Send(p: FootProps) {
  return (
    <>
      <Button
        size="md"
        loading={p.busy}
        disabled={p.locked || Boolean(p.held) || p.body.trim() === ''}
        onPress={p.onSend}
      >
        {p.busy ? p.words.sending : p.words.send}
      </Button>
      {p.words.sendKey ? <Key>{p.words.sendKey}</Key> : null}
    </>
  );
}

/** No status of its own yet: the line says the checks and the cost, and what is set to happen. */
const plain = (p: FootProps) =>
  p.mode !== 'note' && p.status !== 'sent' && p.status !== 'failed' && p.status !== 'offline';

/**
 * The quiet line on its own: the checks and the cost, who sees a note, or how it went. A time it
 * is set to go and a reminder each take a quiet row of their own under it (INBOX-07).
 */
export function QuietLine(p: FootProps) {
  const notes = plain(p);
  return (
    <View style={styles.quiet}>
      <View style={styles.line}>
        <Quiet {...p} />
      </View>
      {notes && p.scheduledNote ? (
        <Said icon="clock" ink="text-muted" text={p.scheduledNote} />
      ) : null}
      {notes && p.remindNote ? <Said icon="bell" ink="text-muted" text={p.remindNote} /> : null}
    </View>
  );
}

/**
 * A glyph and its words, bound: the words wrap beside the glyph, never under it, and the one
 * action that answers them sits after.
 */
function Said(p: {
  /** Left out: the words alone, when there is nothing to pass yet. */
  icon?: IconName;
  ink: ColorToken;
  text: string;
  action?: string;
  onPress?: () => void;
}) {
  return (
    <View style={styles.said}>
      <View style={styles.bound}>
        {p.icon ? <Icon name={p.icon} size="sm" color={p.ink} /> : null}
        <View style={styles.words}>
          <Text variant="caption" color="text-body">
            {p.text}
          </Text>
        </View>
      </View>
      {p.action ? (
        <Button size="sm" variant="ghost" onPress={p.onPress}>
          {p.action}
        </Button>
      ) : null}
    </View>
  );
}

/**
 * What it is about to do or just did: the checks and the cost, who sees a note, or how it went.
 * A failure names its cause, and Send is the one way to try again.
 */
function Quiet(p: FootProps) {
  const w = p.words;
  if (p.status === 'sent')
    return (
      <Said
        icon="circle-check"
        ink="success-solid"
        text={w.sent}
        action={w.undo}
        onPress={p.onUndo}
      />
    );
  if (p.status === 'failed') return <Said icon="circle-alert" ink="error-ink" text={w.failed} />;
  if (p.status === 'offline')
    return <Said icon="triangle-alert" ink="attention-ink" text={w.offline} />;
  if (p.mode === 'note') return <Said icon="lock" ink="text-muted" text={w.private} />;
  const look = CHECK_LOOK[p.checksStatus ?? 'pass'];
  return (
    <>
      {p.checks ? (
        <Said icon={p.checksPlain ? undefined : look.icon} ink={look.ink} text={p.checks} />
      ) : null}
      {p.checks && p.cost ? <Sep /> : null}
      {p.cost ? (
        <Figure tone="muted" size="sm">
          {p.cost}
        </Figure>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create((theme) => ({
  foot: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.space['space-2'],
  },
  /** The line, then a row each for a time it goes and a reminder. */
  quiet: {
    gap: theme.space['space-1'],
    flexShrink: 1,
    minWidth: 0,
    paddingStart: theme.space['space-1'],
  },
  /** One line: the words give way, so the "·" and the cost stay beside them. */
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space['space-2'],
    minWidth: 0,
  },
  said: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space['space-2'],
    flexShrink: 1,
    minWidth: 0,
  },
  bound: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.space['space-2'],
    flexShrink: 1,
    minWidth: 0,
  },
  words: { flexShrink: 1, minWidth: 0 },
  actions: {
    flexDirection: 'row',
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: theme.space['space-1'],
  },
}));
