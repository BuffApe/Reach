import { useT } from '@buffcore/i18n/react';
import { Button, Icon, IconButton, Text } from '@buffcore/ui';
import { useWindowDimensions, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Face } from '../../../../design/components/Face.tsx';
import { Back } from '../../../../design/parts/Back.tsx';
import type { ThreadPerson } from './inbox-types.ts';
import { useSize } from './size.tsx';
import { AssignSlot } from './ThreadAssign.tsx';
import { type HolderLineProps, type ThreadRole, useHolder } from './ThreadLines.tsx';

export interface ThreadHeadProps extends HolderLineProps {
  subject: string;
  /** The address it came to ("hello@"). */
  address: string;
  role: ThreadRole;
  /** In Spam: no one holds it, and there is nothing to snooze or mark done. */
  spam?: boolean;
  /** One email her product sent (C-137): no one holds it, and there is nothing to mark done. */
  fromProduct?: boolean;
  onSnooze: () => void;
  onDone: () => void;
}

/** The head's tools (look C): who holds it as a (+) slot or a face, snooze, then Done. */
function Tools(p: ThreadHeadProps) {
  const t = useT();
  const h = useHolder(p);
  if (p.spam || p.fromProduct) return null;
  const team = p.role !== 'watcher';
  return (
    <View style={styles.tools}>
      <AssignSlot face={h.face} action={h.action} />
      {team ? (
        <>
          <IconButton icon="clock" label={t('app.inbox.snooze')} size="sm" onPress={p.onSnooze} />
          <Button size="sm" variant="ghost" icon="check" onPress={p.onDone}>
            {t('app.inbox.done')}
          </Button>
        </>
      ) : null}
    </View>
  );
}

/**
 * A thread's head on a tablet or computer (look C): the subject, the address and who holds it,
 * then its tools: the holder's (+) slot or face (a tap is "I'm on it", "Take it" or "Hand to
 * Sam"), snooze and Done. On a tablet the subject has the first line to itself, whole, and the
 * address, the holder and the tools share the line under it.
 */
export function ThreadHead(p: ThreadHeadProps) {
  const t = useT();
  const held = useHolder(p);
  const words = p.spam ? t('app.mail.inSpam.short') : held.words;
  const stacked = useSize() === 'tablet';
  const sub = (
    <View style={styles.sub}>
      <Icon name="mail" size="sm" color="text-muted" />
      <Text variant="caption" color="text-muted">
        {p.address}
      </Text>
      {/* Her product's one email has no holder to name: the address alone. */}
      {p.fromProduct ? null : (
        <>
          <Text variant="caption" color="text-subtle">
            ·
          </Text>
          <Text variant="caption" weight="medium" color="text-body">
            {words}
          </Text>
        </>
      )}
    </View>
  );
  return (
    <View style={styles.head(stacked)}>
      <View style={styles.fill}>
        <Text variant="title" color="text-strong" numberOfLines={stacked ? 2 : 1}>
          {p.subject}
        </Text>
        {stacked ? null : sub}
      </View>
      {stacked ? (
        <View style={styles.under}>
          <View style={styles.fill}>{sub}</View>
          <Tools {...p} />
        </View>
      ) : (
        <Tools {...p} />
      )}
    </View>
  );
}

/**
 * A phone thread's bar: back, the person's face, name and what they are. "More" is the bar's own
 * action at its end edge (INBOX-09), so it never moves with the name's length.
 */
export function PhoneThreadBar(p: { person: ThreadPerson; onBack: () => void }) {
  const t = useT();
  const { width } = useWindowDimensions();
  const kind = [p.person.kind, p.person.org].filter(Boolean).join(' · ');
  return (
    <View style={styles.bar(width)}>
      <Back label={t('app.back')} onPress={p.onBack} />
      <Face {...p.person} size={40} />
      <View style={styles.fill}>
        <Text variant="body-lg" weight="semibold" color="text-strong" numberOfLines={1}>
          {p.person.name}
        </Text>
        {kind ? (
          <Text variant="caption" color="text-muted" numberOfLines={1}>
            {kind}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

/** The thread's "More" (snooze, Done, Reply all, Forward), at the phone bar's end. */
export function ThreadMore({ onMore }: { onMore: () => void }) {
  const t = useT();
  return <IconButton icon="ellipsis" label={t('app.thread.more')} onPress={onMore} />;
}

const styles = StyleSheet.create((theme) => ({
  /** One row on a computer; on a tablet, the subject over a line of the rest. */
  head: (stacked: boolean) => ({
    flexDirection: stacked ? 'column' : 'row',
    alignItems: stacked ? 'stretch' : 'center',
    gap: theme.space[stacked ? 'space-1' : 'space-2'],
    paddingTop: theme.space['space-3'],
    paddingBottom: theme.space['space-2'],
    paddingStart: theme.space['space-6'],
    paddingEnd: theme.space['space-3'],
  }),
  fill: { flex: 1, minWidth: 0 },
  under: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-2'] },
  tools: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-1'] },
  sub: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: theme.space['space-2'],
    paddingTop: theme.space['space-1'],
  },
  /**
   * The top bar's start sizes to what it holds, so a long name or address (an address new to
   * People, C-111) is held to the phone's width, less the bar's own padding and More at its end,
   * and ends in an ellipsis.
   */
  bar: (width: number) => ({
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.space['space-3'],
    maxWidth: width - 2 * theme.space['space-4'] - theme.size.target,
    paddingVertical: theme.space['space-2'],
    paddingEnd: theme.space['space-2'],
  }),
}));
