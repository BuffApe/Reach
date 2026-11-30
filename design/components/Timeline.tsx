import { Button, Icon, Text, usePhone } from '@buffcore/ui';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { NoteCard } from '../thread/Note.tsx';
import { EventLine, Replying } from '../thread/Quiet.tsx';
import { chatRows, mailRows, type Row } from '../thread/rows.ts';
import type { TimelineItem, TimelineProps, TimelineWords } from '../thread/types.ts';
import { EmptyState } from './EmptyState.tsx';
import { Figure } from './Figure.tsx';
import { MessageBubble } from './MessageBubble.tsx';

export type { Confidence, TimelineItem, TimelineProps, TimelineWords } from '../thread/types.ts';

type ItemRow = Extract<Row, { kind: 'item' }>;

/** In a mail thread, a note or an event starts where the message words do, past the face. */
function Indent({ on, children }: { on: boolean; children: ReactNode }) {
  if (!on) return children;
  return (
    <View style={styles.indent}>
      <View style={styles.face} />
      <View style={styles.grow}>{children}</View>
    </View>
  );
}

/** A time or a day, centered between groups. */
function Stamp({ label, time }: { label: string; time?: boolean }) {
  return (
    <View style={styles.stamp}>
      {time ? (
        <Figure tone="muted" size="sm">
          {label}
        </Figure>
      ) : (
        <Text variant="caption" weight="medium" color="text-muted">
          {label}
        </Text>
      )}
    </View>
  );
}

/** One row's item, drawn the way its kind and the layout ask. */
function Item({ row, chat, words }: { row: ItemRow; chat: boolean; words: TimelineWords }) {
  const { item } = row;
  switch (item.kind) {
    case 'message': {
      const shape = chat ? 'bubble' : row.open ? 'mail' : 'folded';
      return <MessageBubble {...item} shape={shape} last={row.last} />;
    }
    case 'note':
      return (
        <Indent on={!chat}>
          <NoteCard {...item} privateWord={words.private} size={chat ? 'body' : 'body-sm'} />
        </Indent>
      );
    case 'replying':
      return (
        <Replying
          who={item.who}
          label={item.label}
          chat={chat}
          ring={chat ? 'surface-canvas' : 'surface-panel'}
        />
      );
    case 'day':
      return <Stamp label={item.label} />;
    default:
      return (
        <Indent on={!chat}>
          <EventLine {...event(item)} center={chat} />
        </Indent>
      );
  }
}

/** A call, an event, a stage change, what the AI did or who holds it, as one line's glyph and words. */
function event(item: Exclude<TimelineItem, { kind: 'message' | 'note' | 'replying' | 'day' }>) {
  switch (item.kind) {
    case 'call':
      return {
        icon: 'phone',
        parts: [item.label, item.detail, item.channelLabel],
        time: item.time,
      } as const;
    case 'ai':
      return {
        icon: item.confidence === 'low' ? 'circle-help' : 'pen-line',
        ink: item.confidence === 'low' ? 'attention-ink' : undefined,
        parts: [item.label, item.detail, item.confidenceLabel],
        time: item.time,
      } as const;
    case 'holder':
      return { icon: 'user', who: item.who, parts: [item.label] } as const;
    default:
      return {
        icon: item.kind === 'stage' ? 'tag' : 'flag',
        parts: [item.label],
        time: item.time,
      } as const;
  }
}

/** Loading or not loaded: a glyph and a few words, and the retry. Never a tinted box. */
function Said({
  icon,
  title,
  body,
  action,
}: {
  icon: 'loader-circle' | 'circle-alert';
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <View style={styles.said}>
      <Icon name={icon} size="md" color={icon === 'circle-alert' ? 'error-ink' : 'text-muted'} />
      <View style={styles.grow}>
        <Text variant="label" weight="semibold" color="text-strong">
          {title}
        </Text>
        <Text variant="caption" color="text-muted">
          {body}
        </Text>
      </View>
      {action}
    </View>
  );
}

/**
 * A conversation, not a list of alerts. On a computer: mail blocks with faces, the older messages
 * folded to a line. On a phone: bubbles in groups, the time between them. Notes are the team's
 * cream cards, "Sam is replying" is live dots and words, and everything else is one quiet line.
 */
export function Timeline(p: TimelineProps) {
  const phone = usePhone();
  const chat = (p.layout ?? (phone ? 'chat' : 'mail')) === 'chat';
  const status = p.status ?? 'ready';
  const w = p.words;
  if (status === 'loading')
    return <Said icon="loader-circle" title={w.loading} body={w.loadingBody} />;
  if (status === 'error') {
    const retry = (
      <Button size="sm" variant="secondary" onPress={p.onRetry}>
        {w.retry}
      </Button>
    );
    return <Said icon="circle-alert" title={w.errorTitle} body={w.errorBody} action={retry} />;
  }
  if (status === 'empty' || p.items.length === 0) {
    return <EmptyState icon="message-square-text" title={w.emptyTitle} body={w.emptyBody} />;
  }
  const rows = chat ? chatRows(p.items) : mailRows(p.items);
  return (
    <View style={styles.list(chat)}>
      {p.earlierLabel ? (
        <View style={styles.stamp}>
          <Button variant="ghost" size="sm" onPress={p.onEarlier}>
            {p.earlierLabel}
          </Button>
        </View>
      ) : null}
      {rows.map((row) =>
        row.kind === 'stamp' ? (
          <Stamp key={row.id} label={row.label} time />
        ) : (
          <Item key={row.item.id} row={row} chat={chat} words={w} />
        ),
      )}
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  list: (chat: boolean) => ({ gap: theme.space[chat ? 'space-2' : 'space-4'] }),
  indent: { flexDirection: 'row', gap: theme.space['space-3'] },
  face: { width: 32 },
  grow: { flex: 1, minWidth: 0 },
  stamp: { alignItems: 'center', paddingTop: theme.space['space-2'] },
  said: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-3'] },
}));
