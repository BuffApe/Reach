import { useT } from '@buffcore/i18n/react';
import { focusRing, Text } from '@buffcore/ui';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Composer } from '../../../../design/components/Composer.tsx';
import { Face } from '../../../../design/components/Face.tsx';
import { AskCard } from './AskCard.tsx';
import { useComposerWords } from './composer-words.ts';
import type { ThreadComposerProps } from './inbox-types.ts';
import { useFromLabel, useReplyChecks, useReplyFiles } from './reply-words.ts';
import { QuietLine } from './ThreadLines.tsx';

/** A note that ends with "@": the teammates it can mention, a tap each. */
function Mentions(p: ThreadComposerProps) {
  const t = useT();
  return (
    <View style={styles.row}>
      <Text variant="caption" color="text-muted">
        {t('app.thread.mention')}
      </Text>
      {p.mentionable?.map((m) => (
        <Pressable
          key={m.key}
          accessibilityRole="button"
          onPress={() => p.onMention(m.key)}
          style={(s: { pressed: boolean; focused?: boolean }) => [
            styles.pick,
            styles.focus(s.focused),
          ]}
        >
          <Face name={m.name} hue={m.hue} initials={m.initials} team={m.team} size={20} />
          <Text variant="label" weight="semibold" color="text-strong">
            {m.name}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

/**
 * The composer itself: Reply or Note, From (as its owner, when it is theirs) and To with Cc and
 * Bcc at its end, the field, the files, and the extras: a file, Send later, "Remind me if no
 * reply". Docked on a phone, To is the thread's person, named in the bar above, so only Reply all
 * says it.
 */
function ReplyComposer(
  p: ThreadComposerProps & {
    offline?: boolean;
    docked: boolean;
    limit: string;
    watching?: boolean;
  },
) {
  const t = useT();
  const words = useComposerWords();
  const checks = useReplyChecks(p);
  const files = useReplyFiles(p, p.limit);
  const from = useFromLabel(p);
  const note = p.mode === 'note';
  const reply = p.canReply && !note;
  const send = note ? t('app.thread.addNote') : p.sendAt ? t('app.later.schedule') : words.send;
  return (
    <Composer
      shape={p.docked ? 'sheet' : 'card'}
      mode={p.mode}
      onMode={p.canReply ? p.onMode : undefined}
      from={{ label: from, person: p.fromWho, badge: p.fromBy }}
      to={p.docked && !p.toAll ? undefined : { label: p.toAll ?? p.to.name, person: p.to }}
      onCopies={reply ? p.onCopies : undefined}
      copied={p.copies.names ? t('app.thread.copied', { names: p.copies.names }) : undefined}
      body={p.body}
      // A person by first name; a company, a newsletter or a bare address: "Reply…", which fits.
      bodyHint={
        note
          ? t('app.thread.noteHint')
          : p.toFirst
            ? t('app.thread.replyHint', { name: p.toFirst })
            : t('app.thread.replyHintBare')
      }
      onBody={p.onBody}
      attachments={reply ? files : undefined}
      onAttach={reply ? p.onAttach : undefined}
      onRemove={p.onUnattach}
      onLater={reply ? p.onLater : undefined}
      scheduledNote={p.sendAt ? t('app.later.note', { when: p.sendAt }) : undefined}
      onRemind={reply ? p.onRemind : undefined}
      remindNote={p.remindOn ? t('app.remind.note', { day: p.remindOn }) : undefined}
      checks={checks.words}
      checksStatus={checks.status}
      cost={t('app.thread.cost', { amount: p.cost })}
      held={reply && Boolean(p.held)}
      open={p.open === 'copies' ? undefined : p.open}
      status={p.offline ? 'offline' : p.sent ? 'sent' : 'editing'}
      onSend={p.onSend}
      onUndo={p.onUndo}
      // A watcher's quiet line says what watching allows, as the bar says "Watching" (INBOX-10).
      words={{
        ...words,
        send,
        private: p.watching ? t('app.thread.holder.watching') : words.private,
      }}
    />
  );
}

/**
 * The composer under a thread (C-020, C-114, C-111, C-113, C-116): the composer, how the reply will
 * be signed, and, in a note, the teammates "@" can mention. When a teammate replied a moment ago,
 * sending asks first, in the composer's place, and "Keep mine as a draft" says what not sending
 * does. On someone's own address with no yes, it says only they send from it, and she can note.
 * Docked on a phone it is a sheet on the bottom edge; the signature is said on a wider screen.
 */
export function ThreadComposer(
  p: ThreadComposerProps & {
    offline?: boolean;
    docked?: boolean;
    limit: string;
    /** A watcher: the quiet line says "Read and add notes". */
    watching?: boolean;
  },
) {
  const t = useT();
  const docked = Boolean(p.docked);
  if (p.asking) {
    return (
      <View style={[styles.inset(docked), styles.foot(docked)]}>
        <AskCard
          who={p.asking.who}
          title={t('app.thread.askSecond', { name: p.asking.first, ago: p.asking.ago })}
          // Her words stay in sight while she decides (INBOX-23).
          body={p.body}
          cancel={t('app.thread.keepDraft')}
          confirm={t('app.thread.sendAnyway')}
          onCancel={p.onAskCancel}
          onConfirm={p.onSendAnyway}
        />
      </View>
    );
  }
  const note = p.mode === 'note';
  const picking = note && /@\p{L}*$/u.test(p.body) && (p.mentionable?.length ?? 0) > 0;
  return (
    <View style={styles.dock}>
      {p.onlyOwner ? (
        <View style={styles.inset(docked)}>
          <QuietLine icon="lock">
            <Text variant="caption" color="text-body">
              {t('app.thread.onlyOwner', p.onlyOwner)}
            </Text>
          </QuietLine>
        </View>
      ) : null}
      {picking ? (
        <View style={styles.inset(docked)}>
          <Mentions {...p} />
        </View>
      ) : null}
      <ReplyComposer {...p} docked={docked} />
      {!note && !docked && p.signature ? (
        <Text variant="caption" color="text-muted">
          {t('app.thread.signed', { signature: p.signature.replace(/\s*\n+\s*/g, ' · ') })}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create((theme, rt) => ({
  dock: { gap: theme.space['space-2'] },
  /** Docked, the sheet runs edge to edge; what sits over it keeps the phone's gutters. */
  inset: (docked: boolean) => ({ paddingHorizontal: docked ? theme.space['space-4'] : 0 }),
  /** A card in the sheet's place keeps a gap above the phone's bottom edge and its home indicator. */
  foot: (docked: boolean) => ({
    paddingBottom: docked ? theme.space['space-3'] + rt.insets.bottom : 0,
  }),
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: theme.space['space-2'],
  },
  pick: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space['space-2'],
    minHeight: theme.size.target,
    paddingHorizontal: theme.space['space-3'],
    borderRadius: theme.radius['radius-pill'],
    backgroundColor: theme.color['surface-panel'],
    boxShadow: theme.shadow['shadow-panel'],
  },
  focus: (focused?: boolean) => focusRing(theme, focused),
}));
