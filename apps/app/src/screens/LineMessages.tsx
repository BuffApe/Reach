import { useT } from '@buffcore/i18n/react';
import { Icon, Text } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Card } from '../../../../design/components/Card.tsx';
import { Sep } from '../../../../design/parts/Sep.tsx';
import type { LineStatus } from './LinesView.tsx';

export interface LineMessage {
  id: string;
  direction: 'in' | 'out';
  /** The other person. */
  who: string;
  subject: string;
  /** Formatted with `Intl` by the route. */
  time: string;
  /** Sent as her by a teammate: his first name ("Sent by Sam as you"). */
  by?: string;
}

/** Which way it went, as a glyph and a word: received, sent, or sent by a teammate as her. */
function Direction({ m }: { m: LineMessage }) {
  const t = useT();
  const word =
    m.direction === 'in'
      ? t('app.line.received')
      : m.by
        ? t('app.line.sentBy', { name: m.by })
        : t('app.line.sent');
  return (
    <View style={styles.way}>
      <Icon
        name={m.direction === 'in' ? 'download' : 'arrow-up-right'}
        size="sm"
        color="text-muted"
      />
      <Text variant="caption" weight="medium" color="text-body">
        {word}
      </Text>
    </View>
  );
}

/** One message: its subject on the whole line, then which way it went, who and when. */
function Row({ m, first }: { m: LineMessage; first: boolean }) {
  return (
    <View style={styles.row(first)}>
      <Text variant="label" weight="semibold" color="text-strong" numberOfLines={1}>
        {m.subject}
      </Text>
      <View style={styles.meta}>
        <Direction m={m} />
        <Sep />
        <Text variant="caption" color="text-muted">
          {m.who}
        </Text>
        <Sep />
        <Text variant="caption" color="text-muted">
          {m.time}
        </Text>
      </View>
    </View>
  );
}

/** Its recent messages in one card, newest first; none yet says why: waiting, or held but still arriving. */
export function LineMessages(p: {
  messages: readonly LineMessage[];
  status: LineStatus;
  mailStillArrives?: boolean;
}) {
  const t = useT();
  return (
    <Card title={t('app.line.messages')}>
      {p.messages.length === 0 ? (
        <Text variant="body-sm" color="text-muted">
          {t(
            p.status === 'ready'
              ? 'app.line.none'
              : p.status === 'held'
                ? p.mailStillArrives === false
                  ? 'app.line.noneHeldSend'
                  : 'app.line.noneHeld'
                : 'app.line.noneWaiting',
          )}
        </Text>
      ) : (
        <View>
          {p.messages.map((m, i) => (
            <Row key={m.id} m={m} first={i === 0} />
          ))}
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create((theme) => ({
  row: (first: boolean) => ({
    gap: theme.space['space-1'],
    paddingVertical: theme.space['space-2'],
    borderTopWidth: first ? 0 : theme.border['border-width-hairline'],
    borderTopColor: theme.color['border-hairline'],
  }),
  meta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: theme.space['space-1'],
  },
  way: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-1'] },
}));
