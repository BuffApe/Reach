import { useT } from '@buffcore/i18n/react';
import { ActionBar, AppFrame, Button, Page, Sheet } from '@buffcore/ui';
import { type ReactNode, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { KeyboardSafe } from '../../../../design/components/KeyboardSafe.tsx';
import { reachRadius } from '../../../../design/reach-tokens.ts';
import { LeaveSheet } from './LeaveSheet.tsx';
import { LoadState } from './LoadState.tsx';
import { NetLine } from './NetBanner.tsx';
import { PageBar, UnderBar } from './PageBar.tsx';
import { PageHead } from './PageHead.tsx';
import { useSize } from './size.tsx';
import { useTaskCoversTabs } from './task-tabs.tsx';

/** How the screen's data is: there, on its way, or failed. A failed one offers a retry. */
export type Load = 'ready' | 'loading' | 'error';

export interface PageFrameProps {
  /** The screen's name: a section's large title, a pushed screen's heading, or a task's bar. */
  title: string;
  /**
   * The page's own heading, when it says more than the name ("258 people are ready to come in").
   * `null` when the content draws its own head (a person's profile, a line's address).
   */
  heading?: string | null;
  /** One muted line held under the heading: what this screen is for. */
  intro?: string;
  /** A section's top screen (People, More...): the large title only, no bar and no back. */
  top?: boolean;
  /** The name sits in the bar beside back, with no heading in the page (a view of the Inbox). */
  inBar?: boolean;
  /** Muted beside the name in the bar: how many wait. */
  count?: string;
  /** At most one action at the bar's end, such as a list's filter. */
  barEnd?: ReactNode;
  /** A pushed screen's back, at the start. In a task it is the step back, in the foot. */
  onBack?: () => void;
  /** The section back goes to, beside the chevron ("People"). */
  backTo?: string;
  /** Makes this a task with steps: Close at the start; a centered sheet on a tablet or computer. */
  onClose?: () => void;
  /** Something would be lost if the task closed now (a picked file, typed words): Close asks first. */
  dirty?: boolean;
  offline?: boolean;
  load?: Load;
  onRetry?: () => void;
  /** The one primary action at the bottom; at most one per screen. */
  primary?: ReactNode;
  /** On a phone the primary takes the bar's whole width ("Check them", look C), as a task's always does. */
  wide?: boolean;
  secondary?: ReactNode;
  /** Shown over the screen, such as a toast host. */
  overlay?: ReactNode;
  /** A pushed list read across the pane on a computer (the AI's record): the page's reading width. */
  width?: 'narrow' | 'reading';
  /** A page she writes on (an update's draft, a template): her field stays above the keyboard. */
  writing?: boolean;
  children: ReactNode;
}

/**
 * What shows in place of the content while it loads or after it failed, else the content, under
 * the offline line when there is no connection (polish PC-03: lines, never tinted boxes). The
 * screen's heading comes first either way, so one screen loading never looks like another. Loading
 * is rows of quiet bars; a failed read is one line with Try again, and never says "nothing was
 * charged": a read charges nothing.
 */
function Body({ p, head }: { p: PageFrameProps; head: ReactNode }) {
  const load = p.load ?? 'ready';
  const net = <NetLine offline={p.offline} />;
  if (load === 'ready') {
    return (
      <>
        {net}
        {head}
        {p.children}
      </>
    );
  }
  return (
    <>
      {net}
      {head}
      <LoadState card load={load} onRetry={p.onRetry} />
    </>
  );
}

/**
 * The frame the section, pushed and task screens share (plan/structure.md, polish PC-04). A
 * section's top screen has its large title and no bar. A pushed screen has back at the start of a
 * bar on the canvas. A task has Close at the start of a bar on the panel and its name in the middle,
 * asking first when something would be lost, and its step back in the foot; on a tablet or computer
 * it opens as a centered 640 px sheet over its section. On a phone the actions sit at the bottom; on
 * a tablet or computer, at the foot of the page's column, never in the window's corner. While loading
 * it says so, and when it failed it offers a retry; the actions wait for content.
 */
export function PageFrame(p: PageFrameProps) {
  const t = useT();
  const size = useSize();
  const [leaving, setLeaving] = useState(false);
  const task = Boolean(p.onClose);
  useTaskCoversTabs(task);
  const close = p.onClose ? () => (p.dirty ? setLeaving(true) : p.onClose?.()) : undefined;
  // A task's step back is a quiet "Back" in its foot, so Close is the bar's one way out.
  const stepBack =
    task && p.onBack ? (
      <Button variant="ghost" size="lg" onPress={p.onBack}>
        {t('app.back')}
      </Button>
    ) : null;
  const parts: Parts = {
    head: <PageHead p={p} task={task} ready={(p.load ?? 'ready') === 'ready'} />,
    bar: p.top ? undefined : <FrameBar p={p} close={close} />,
    secondary:
      stepBack || p.secondary ? (
        <>
          {stepBack}
          {p.secondary}
        </>
      ) : undefined,
  };
  return (
    <>
      {close && size !== 'phone' ? (
        <TaskSheet p={p} parts={parts} close={close} />
      ) : (
        <Framed p={p} parts={parts} phone={size === 'phone'} />
      )}
      {p.overlay}
      <LeaveSheet
        open={leaving}
        onStay={() => setLeaving(false)}
        onLeave={() => {
          setLeaving(false);
          p.onClose?.();
        }}
      />
    </>
  );
}

/** What the frame draws around the content: the page's heading, the bar, the foot's quiet actions. */
interface Parts {
  head: ReactNode;
  bar: ReactNode;
  secondary: ReactNode;
}

/** The bar's back or Close, and the name it carries (a task's, or a pushed list's). */
function FrameBar({ p, close, flat }: { p: PageFrameProps; close?: () => void; flat?: boolean }) {
  const t = useT();
  const task = Boolean(p.onClose);
  return (
    <PageBar
      task={task}
      flat={flat}
      title={task || p.inBar ? p.title : undefined}
      count={p.inBar ? p.count : undefined}
      end={p.barEnd}
      width={p.width}
      close={close ? { label: t('app.close'), onPress: close } : undefined}
      back={
        p.onBack && !task
          ? {
              label: p.backTo ? t('app.backTo', { place: p.backTo }) : t('app.back'),
              to: p.backTo,
              onPress: p.onBack,
            }
          : undefined
      }
    />
  );
}

/** A task on a tablet or computer: a centered 640 px sheet, the same bar on top, its actions below. */
function TaskSheet({ p, parts, close }: { p: PageFrameProps; parts: Parts; close: () => void }) {
  const t = useT();
  const ready = (p.load ?? 'ready') === 'ready';
  return (
    <Sheet
      open
      onClose={close}
      closeLabel={t('app.close')}
      closeButton={false}
      placement="dialog"
      width={640}
      footer={
        ready ? (
          <>
            {parts.secondary}
            {p.primary}
          </>
        ) : undefined
      }
    >
      {/* The sheet is the panel already: its bar needs no edge of its own. */}
      <FrameBar p={p} close={close} flat />
      <ScrollView style={styles.sheetBody}>
        <Page width="narrow" density="compact">
          <Body p={p} head={parts.head} />
        </Page>
      </ScrollView>
    </Sheet>
  );
}

/**
 * A screen in the window: the bar, the page, and its actions at the bottom on a phone (a task's the
 * bar's whole width) or, on a tablet or computer, ending the column they belong to (PEOPLE-15).
 */
function Framed({ p, parts, phone }: { p: PageFrameProps; parts: Parts; phone: boolean }) {
  const actions = (p.load ?? 'ready') === 'ready' && (p.primary || parts.secondary);
  const frame = (
    <AppFrame
      topBar={parts.bar}
      actionBar={
        actions && phone ? (
          <ActionBar
            primary={p.primary}
            secondary={parts.secondary}
            fullWidth={Boolean(p.onClose) || p.wide}
          />
        ) : undefined
      }
    >
      <Page width={p.width ?? 'narrow'}>
        {/* A section's top has no bar; a task's is the panel's: both keep BuffCore's room. */}
        {p.top || p.onClose ? (
          <Body p={p} head={parts.head} />
        ) : (
          <UnderBar gap="space-6">
            <Body p={p} head={parts.head} />
          </UnderBar>
        )}
        {actions && !phone ? (
          <View style={styles.foot}>
            <View style={styles.secondary}>{parts.secondary}</View>
            {p.primary}
          </View>
        ) : null}
      </Page>
    </AppFrame>
  );
  return p.writing ? <KeyboardSafe>{frame}</KeyboardSafe> : frame;
}

const styles = StyleSheet.create((theme, rt) => ({
  /** Secondary actions at the column's start, the primary at its end. */
  foot: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: theme.space['space-2'],
  },
  secondary: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: theme.space['space-2'] },
  /**
   * A tall task scrolls inside its sheet, so Close and the footer stay on the screen. Its cards sit
   * on the canvas there too, so they lift as they do on a phone (START-07).
   */
  sheetBody: {
    flexGrow: 0,
    maxHeight:
      rt.screen.height -
      theme.size['height-top-bar'] -
      theme.size['height-action-bar'] -
      2 * theme.space['space-12'],
    backgroundColor: theme.color['surface-canvas'],
    borderRadius: reachRadius(theme, 'radius-card'),
  },
}));
