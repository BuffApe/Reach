import { useT } from '@buffcore/i18n/react';
import { Button, focusRing, Icon, type IconName, Text } from '@buffcore/ui';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Face, type FacePerson } from '../../../../design/components/Face.tsx';
import type { Holding } from './inbox-types.ts';
import { EmptySlot } from './ThreadAssign.tsx';

/** Who may do what on a thread (Q9): the owner, a teammate, or a watcher who only reads and notes. */
export type ThreadRole = 'owner' | 'teammate' | 'watcher';

export interface HolderLineProps {
  holding: Holding;
  role: ThreadRole;
  /** She tried to pick it up, and someone else got there first. */
  raced?: boolean;
  /** A teammate tried to take what someone else holds. */
  denied?: boolean;
  /** The teammate "Hand to" hands to, by first name. */
  handTo?: string;
  /** It came to a teammate's own address: theirs, by first name (J10). Nobody else holds it. */
  own?: string;
  /** The AI is asking who it is for (C-022): its Yes takes it, so no "I'm on it" here. */
  asked?: boolean;
  /** The composer is already a note: "Ask in a note" isn't offered again. */
  noting?: boolean;
  /** Her yes is in force on the owner's own address (C-113): their first name, until when. */
  sendsAs?: { name: string; until?: string };
  onHold: () => void;
  onTake: () => void;
  onHand: () => void;
  /** Asks the holder in a note instead (after "denied"). */
  onAsk: () => void;
}

/** The one thing she can do about who holds it, with its glyph. */
export interface HolderAction {
  label: string;
  icon: IconName;
  onPress: () => void;
}

/** "Ask in a note": none while the composer is already a note. */
function askOf(p: HolderLineProps, label: string): HolderAction | undefined {
  return p.noting ? undefined : { label, icon: 'message-square-text', onPress: p.onAsk };
}

/** Mail to a teammate's own address is theirs: no Take it, only a note to them, or her yes. */
function ownOf(p: HolderLineProps & { own: string }, t: ReturnType<typeof useT>) {
  const face = p.holding.kind === 'mate' ? p.holding.who : undefined;
  if (p.sendsAs) {
    const { name, until } = p.sendsAs;
    const words = until
      ? t('app.thread.holder.sendsAs', { name, time: until })
      : t('app.thread.holder.sendsAsOpen', { name });
    return { words, face };
  }
  const words = t('app.thread.holder.own', { name: p.own });
  return { words, face, action: askOf(p, t('app.thread.ask')) };
}

/** Who holds it, in words, and the one thing she can do about it: hold, take, hand over or ask. */
export function useHolder(p: HolderLineProps): {
  words: string;
  face?: FacePerson;
  action?: HolderAction;
} {
  const t = useT();
  const h = p.holding;
  // A watcher only reads and notes: who holds it shows as their face, with nothing to take.
  if (p.role === 'watcher') {
    return { words: t('app.thread.holder.watcher'), face: h.kind === 'nobody' ? undefined : h.who };
  }
  if (p.own) return ownOf({ ...p, own: p.own }, t);
  if (h.kind === 'nobody') {
    const hold: HolderAction = {
      label: t('app.thread.hold'),
      icon: 'user-plus',
      onPress: p.onHold,
    };
    return { words: t('app.thread.holder.nobody'), action: p.asked ? undefined : hold };
  }
  if (h.kind === 'me') {
    const hand: HolderAction | undefined = p.handTo
      ? { label: t('app.inbox.handTo', { name: p.handTo }), icon: 'arrow-right', onPress: p.onHand }
      : undefined;
    return { words: t('app.thread.holder.me'), face: h.who, action: hand };
  }
  if (p.denied) {
    return {
      words: t('app.thread.holder.denied', { name: h.first }),
      face: h.who,
      action: askOf(p, t('app.thread.ask')),
    };
  }
  return {
    words: t(p.raced ? 'app.thread.holder.raced' : 'app.thread.holder.mate', { name: h.first }),
    face: h.who,
    action: { label: t('app.thread.take'), icon: 'user-plus', onPress: p.onTake },
  };
}

/**
 * The slim bar under a phone's thread bar: who holds it (their face, or the dashed (+) slot while
 * nobody does), the address, and the one quiet action ("Take it", "I'm on it", "Hand to Sam").
 */
export function HolderBar(p: HolderLineProps & { address: string }) {
  const h = useHolder(p);
  return (
    <View style={styles.bar}>
      {h.face ? <Face {...h.face} size={24} /> : <EmptySlot size={24} />}
      <View style={styles.fill}>
        <Text variant="label" weight="semibold" color="text-strong" numberOfLines={2}>
          {h.words}
          <Text variant="label" color="text-muted">{` · ${p.address}`}</Text>
        </Text>
      </View>
      {h.action ? (
        <Button size="sm" variant="ghost" icon={h.action.icon} onPress={h.action.onPress}>
          {h.action.label}
        </Button>
      ) : null}
    </View>
  );
}

/** One quiet line in a thread: a glyph, its words, and at most one action. Never a tinted box. */
export function QuietLine(p: { icon: IconName; children: ReactNode; action?: ReactNode }) {
  return (
    <View style={styles.line}>
      <Icon name={p.icon} size="sm" color="text-muted" />
      <View style={styles.fill}>{p.children}</View>
      {p.action}
    </View>
  );
}

/** "Replying to: The CSV export is live", opening that update's results (C-023). */
export function ReplyingTo({ name, onPress }: { name: string; onPress: () => void }) {
  const t = useT();
  return (
    <Pressable
      accessibilityRole="link"
      onPress={onPress}
      style={(s: { pressed: boolean; focused?: boolean }) => [styles.link, styles.focus(s.focused)]}
    >
      <Icon name="arrow-up-right" size="sm" color="text-muted" />
      <Text variant="caption" color="text-muted">
        {t('app.thread.replyingTo')}
        <Text variant="caption" weight="semibold" color="text-body">{` ${name}`}</Text>
      </Text>
    </Pressable>
  );
}

/**
 * Her reminder came back: nobody answered since that day (C-116). It is done, or it comes back
 * again at a time she picks (snooze's times): there is nothing left to cancel (INBOX-23).
 */
export function ReminderLine(p: { since: string; onDone: () => void; onAgain: () => void }) {
  const t = useT();
  return (
    <View>
      <QuietLine icon="bell">
        <Text variant="label" weight="semibold" color="text-strong">
          {t('app.thread.noReply', { day: p.since })}
        </Text>
      </QuietLine>
      <View style={styles.acts}>
        <Button size="sm" variant="ghost" icon="check" onPress={p.onDone}>
          {t('app.inbox.done')}
        </Button>
        <Button size="sm" variant="ghost" icon="bell" onPress={p.onAgain}>
          {t('app.thread.remindAgain')}
        </Button>
      </View>
    </View>
  );
}

/**
 * The person asked not to be emailed (C-020): said before she writes, with a channel they did
 * agree to when there is one, and a note to the team as the other way.
 */
export function OptOutLine(p: { name: string; on: string; agreed?: string; onNote: () => void }) {
  const t = useT();
  return (
    <View>
      <QuietLine icon="hand">
        <Text variant="label" weight="semibold" color="text-strong">
          {t('app.thread.optOut', { name: p.name, on: p.on })}
        </Text>
        <Text variant="caption" color="text-muted">
          {p.agreed
            ? t('app.thread.optOut.agreed', { name: p.name, channel: p.agreed })
            : t('app.thread.optOut.none', { name: p.name })}
        </Text>
      </QuietLine>
      {/* Under the words, so they keep the width (INBOX-23). */}
      <View style={styles.acts}>
        <Button size="sm" variant="ghost" icon="message-square-text" onPress={p.onNote}>
          {t('app.thread.writeNote')}
        </Button>
      </View>
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space['space-3'],
    minHeight: theme.size.target,
    paddingVertical: theme.space['space-1'],
    paddingHorizontal: theme.space['space-4'],
    borderBottomWidth: theme.border['border-width-hairline'],
    borderBottomColor: theme.color['border-hairline'],
    backgroundColor: theme.color['surface-panel'],
  },
  fill: { flex: 1, minWidth: 0 },
  line: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-2'] },
  /** Quiet answers under the words, past the glyph, their ghost padding pulled back. */
  acts: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.space['space-1'],
    marginStart: theme.space['space-3'],
  },
  link: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: theme.space['space-2'],
    minHeight: theme.size.target,
    borderRadius: theme.radius['radius-control'],
  },
  focus: (focused?: boolean) => focusRing(theme, focused),
}));
