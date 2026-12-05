import { AppFrame, Page, TopBar } from '@buffcore/ui';
import { useContext, useEffect } from 'react';
import { ScrollView, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { KeyboardSafe } from '../../../../design/components/KeyboardSafe.tsx';
import { DockLift } from './dock-lift.ts';
import { LoadState } from './LoadState.tsx';
import { NetBanner, NetLine } from './NetBanner.tsx';
import { PaneBody } from './PeopleSection.tsx';
import { ReplySheets } from './ReplySheets.tsx';
import { useSize } from './size.tsx';
import { FileViewer, ForwardedFrom, MailTools, SpamLine } from './ThreadActions.tsx';
import { AiDock, AiLines, AiSentLine } from './ThreadAi.tsx';
import { AiForBar } from './ThreadAiBar.tsx';
import { ThreadComposer } from './ThreadComposer.tsx';
import { PhoneThreadBar, ThreadHead, ThreadMore } from './ThreadHead.tsx';
import { HolderBar, OptOutLine, ReminderLine, ReplyingTo } from './ThreadLines.tsx';
import { SnoozeSheet, ThreadMenu } from './ThreadSheets.tsx';
import { ThreadTimeline } from './ThreadTimeline.tsx';
import type { ThreadViewProps } from './thread-view-types.ts';
import { RemindSheet } from './WriteSheets.tsx';

export type { ThreadViewProps } from './thread-view-types.ts';

/** The AI asks whether the mail is hers. */
const forYou = (p: ThreadViewProps) => Boolean(p.ai?.forMate?.me);

/** The AI asks who the mail is for: only while nobody holds it. */
const asking = (p: ThreadViewProps) => Boolean(p.ai?.forMate);

/** Who holds it and the one thing she can do about it, for the bar, the head and the menu. */
const holderOf = (p: ThreadViewProps) => ({
  holding: p.holding,
  role: p.role,
  raced: p.raced,
  denied: p.denied,
  handTo: p.handTo,
  own: p.own,
  // "For you?" (C-022): its Yes is "I'm on it", so the bar doesn't ask twice. "For Sam?" asks
  // something else, so her "I'm on it" stays.
  asked: forYou(p),
  // Already a note: "Ask in a note" isn't offered again (INBOX-10).
  noting: p.composer.mode === 'note',
  // Her yes is in force: the bar says until when, in place of asking (C-113).
  sendsAs: p.composer.fromAs ? { name: p.composer.fromAs, until: p.composer.fromUntil } : undefined,
  onHold: p.onHold,
  onTake: p.onTake,
  onHand: p.onHand,
  onAsk: () => p.composer.onMode('note'),
});

/** Mail the AI filed (C-022): a notification nobody holds or answers until she puts it back. */
const filed = (p: ThreadViewProps) => Boolean(p.ai?.sort?.filed);
/** Nobody holds it or answers it here: Spam, filed, or her product's one email (C-137). */
const unheld = (p: ThreadViewProps) => Boolean(p.spam || filed(p) || p.fromProduct);

/** What floats over the thread: snooze, the phone's menu, the reminder, the reply's own, the file viewer. */
function Sheets({ p, phone }: { p: ThreadViewProps; phone: boolean }) {
  return (
    <>
      <SnoozeSheet
        open={p.sheet === 'snooze'}
        options={p.snoozeOptions}
        onSnooze={p.onSnooze}
        onClose={() => p.onSheet(null)}
      />
      {phone ? (
        <ThreadMenu
          {...holderOf(p)}
          others={p.others}
          replyAll={p.replyAll}
          onReplyAll={() => {
            p.onSheet(null);
            p.onReplyAll();
          }}
          onForward={() => {
            p.onSheet(null);
            p.onForward();
          }}
          open={p.sheet === 'menu'}
          onSnooze={() => p.onSheet('snooze')}
          onDone={p.onDone}
          onClose={() => p.onSheet(null)}
        />
      ) : null}
      <RemindSheet
        open={p.sheet === 'remind'}
        name={p.person.first}
        choices={p.remindChoices}
        dates={p.remindDates}
        set={Boolean(p.composer.remindOn)}
        onPick={p.onRemind}
        onClose={() => p.onSheet(null)}
      />
      <ReplySheets p={p} />
      <FileViewer file={p.file} onClose={p.onFileClose} />
    </>
  );
}

/**
 * The thread itself: Spam or a forward first, what it answers, the emails, then what's next. Reply
 * all and Forward sit on the newest mail block's head on a computer, and in "…" on a phone.
 */
function Body({ p, phone }: { p: ThreadViewProps; phone: boolean }) {
  const team = p.role !== 'watcher';
  const tools =
    team && !p.spam && !phone ? (
      <MailTools
        others={p.others}
        replyAll={p.replyAll}
        onReplyAll={p.onReplyAll}
        onForward={p.onForward}
      />
    ) : undefined;
  return (
    <>
      {p.ai ? <AiLines ai={p.ai} /> : null}
      {p.spam ? <SpamLine onNotSpam={p.onNotSpam} /> : null}
      {p.forwardedFrom ? (
        <ForwardedFrom subject={p.forwardedFrom} onPress={p.onForwardedFrom} />
      ) : null}
      {p.replyingTo ? <ReplyingTo name={p.replyingTo} onPress={p.onUpdate} /> : null}
      <ThreadTimeline
        entries={p.entries}
        layout={phone ? 'chat' : 'mail'}
        replying={p.replying}
        earlier={p.earlier}
        onEarlier={p.onEarlier}
        mail={p.mail}
        tools={tools}
      />
      {p.noReplySince ? (
        <ReminderLine
          since={p.noReplySince}
          onDone={p.onDone}
          onAgain={() => p.onSheet('snooze')}
        />
      ) : null}
      {p.ai ? <AiSentLine ai={p.ai} /> : null}
    </>
  );
}

/**
 * At the foot: a person who asked not to be emailed, then the composer (none for Spam). On a
 * phone the composer is a sheet on the bottom edge, so the dock has no gutters of its own, and it
 * tells the toasts how tall it is, so they rise above it.
 */
function Dock({ p, phone }: { p: ThreadViewProps; phone: boolean }) {
  const lift = useContext(DockLift);
  const shown = !unheld(p);
  useEffect(() => {
    if (!shown) lift(0);
    return () => lift(0);
  }, [lift, shown]);
  if (!shown) return null;
  return (
    <View
      style={styles.dock(phone)}
      onLayout={phone ? (e) => lift(e.nativeEvent.layout.height) : undefined}
    >
      {p.optOut ? (
        <View style={styles.gutter(phone)}>
          <OptOutLine
            name={p.person.first}
            on={p.optOut.on}
            agreed={p.optOut.agreed}
            onNote={() => p.composer.onMode('note')}
          />
        </View>
      ) : null}
      {p.ai && (p.ai.draft || p.ai.status === 'failed') ? (
        <View style={styles.gutter(phone)}>
          <AiDock ai={p.ai} />
        </View>
      ) : null}
      <ThreadComposer
        {...p.composer}
        offline={p.offline}
        docked={phone}
        limit={p.limit}
        watching={p.role === 'watcher'}
      />
    </View>
  );
}

/**
 * A phone's thread: the whole screen, no tab bar; Spam has no holder bar and no menu. The docked
 * composer stays above the keyboard while she writes.
 */
function PhoneThread({ p }: { p: ThreadViewProps }) {
  const more = p.role !== 'watcher' && !p.spam && !p.fromProduct;
  return (
    <>
      <KeyboardSafe>
        <AppFrame
          topBar={
            <TopBar
              width="narrow"
              leading={<PhoneThreadBar person={p.person} onBack={p.onBack} />}
              // More holds snooze and Done: at the bar's end edge, never beside the name (INBOX-09).
              actions={more ? <ThreadMore onMore={() => p.onSheet('menu')} /> : undefined}
            />
          }
          banner={
            <>
              {/* While the AI asks who it's for, its question stands in for the bar: nobody holds it. */}
              {unheld(p) ? null : p.ai && asking(p) ? (
                <AiForBar ai={p.ai} onHold={p.onHold} />
              ) : (
                <HolderBar {...holderOf(p)} address={p.address} />
              )}
              <NetBanner offline={p.offline} />
            </>
          }
          actionBar={<Dock p={p} phone />}
        >
          <Page width="narrow" gap="space-3">
            <Body p={p} phone />
          </Page>
        </AppFrame>
      </KeyboardSafe>
      <Sheets p={p} phone />
    </>
  );
}

/**
 * A thread (C-020 to C-116), `/inbox/[id]`. On a phone it fills the screen with no tab bar: back,
 * the person, and "More" in its bar; who holds it in a slim bar under it; the emails; the composer
 * at the bottom. On a tablet or computer it is the thread pane: its head with who holds it and the
 * actions, the emails as mail blocks read cleanly, the older ones folded, the composer at its foot.
 */
export function ThreadView(p: ThreadViewProps) {
  const phone = useSize() === 'phone';
  const load = p.load ?? 'ready';
  if (load !== 'ready') {
    const frame = { load: p.load, offline: p.offline, onRetry: p.onRetry };
    // A phone keeps the thread's own bar (back, the face, the name) while it loads (INBOX-19).
    return phone ? (
      <AppFrame
        topBar={
          <TopBar width="narrow" leading={<PhoneThreadBar person={p.person} onBack={p.onBack} />} />
        }
      >
        <Page width="narrow" gap="space-3">
          <NetLine offline={p.offline} />
          <LoadState card load={load} onRetry={p.onRetry} />
        </Page>
      </AppFrame>
    ) : (
      <PaneBody title={p.subject} padded {...frame}>
        {null}
      </PaneBody>
    );
  }
  if (phone) return <PhoneThread p={p} />;
  return (
    <View style={styles.pane}>
      <ThreadHead
        {...holderOf(p)}
        spam={p.spam}
        fromProduct={p.fromProduct}
        subject={p.subject}
        address={p.address}
        onSnooze={() => p.onSheet('snooze')}
        onDone={p.onDone}
      />
      <NetBanner offline={p.offline} />
      <ScrollView style={styles.fill} contentContainerStyle={styles.body}>
        <Body p={p} phone={false} />
      </ScrollView>
      <Dock p={p} phone={false} />
      <Sheets p={p} phone={false} />
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  pane: { flex: 1, minWidth: 0 },
  fill: { flex: 1 },
  body: {
    gap: theme.space['space-4'],
    paddingHorizontal: theme.space['space-6'],
    paddingTop: theme.space['space-2'],
    paddingBottom: theme.space['space-4'],
  },
  dock: (phone: boolean) => ({
    gap: theme.space['space-2'],
    paddingHorizontal: phone ? 0 : theme.space['space-3'],
    paddingTop: theme.space['space-2'],
    paddingBottom: phone ? 0 : theme.space['space-3'],
  }),
  gutter: (phone: boolean) => ({ paddingHorizontal: phone ? theme.space['space-4'] : 0 }),
}));
