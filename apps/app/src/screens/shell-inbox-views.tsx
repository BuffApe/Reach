/**
 * The Inbox inside the app shell (C-020, Q18), as views a scene can name and the prototype's app
 * composes: on a computer the one column holds the five sections and then the Inbox's views; the
 * list pane holds the views (a phone or tablet), a view's conversations, or search; the thread
 * sits beside it, and the person beside that at 1440 px. On a phone a thread fills the screen, and
 * the new email opens over the section (C-111).
 */
import { useState } from 'react';
import { AppShell, type SectionViews } from './AppShell.tsx';
import { DockLift } from './dock-lift.ts';
import { InboxListView, type InboxListViewProps } from './InboxListView.tsx';
import { InboxPersonPane } from './InboxPersonPane.tsx';
import { InboxSearchView, type InboxSearchViewProps } from './InboxSearchView.tsx';
import { InboxSection, InboxToasts, type InboxToastsProps } from './InboxSection.tsx';
import { InboxViewsView, type InboxViewsViewProps } from './InboxViewsView.tsx';
import type { ShellProps } from './shell-views.tsx';
import { useSize } from './size.tsx';
import { ThreadView, type ThreadViewProps } from './ThreadView.tsx';
import { WriteView, type WriteViewProps } from './WriteView.tsx';

/** What the list pane holds: the views, a view's conversations, or search. */
export type InboxPane =
  | { kind: 'views'; props: InboxViewsViewProps }
  | { kind: 'list'; props: InboxListViewProps }
  | { kind: 'search'; props: InboxSearchViewProps };

export interface InboxScreenProps extends InboxToastsProps {
  pane: InboxPane;
  /** The thread open: beside the list, or the whole phone. */
  thread?: ThreadViewProps;
  /** The new email open (C-111): beside the list, or over the section on a phone. */
  write?: WriteViewProps;
}

function Pane({ pane }: { pane: InboxPane }) {
  switch (pane.kind) {
    case 'views':
      return <InboxViewsView {...pane.props} />;
    case 'list':
      return <InboxListView {...pane.props} />;
    case 'search':
      return <InboxSearchView {...pane.props} />;
  }
}

/** The Inbox's screen inside the shell: one pane at a time on a phone, the desk on wider ones. */
export function InboxScreenView(p: InboxScreenProps) {
  const size = useSize();
  // A phone thread's dock, measured: its toasts rise above the composer (INBOX-13).
  const [dock, setDock] = useState(0);
  if (size === 'phone') {
    return (
      <DockLift.Provider value={setDock}>
        {p.write ? (
          <WriteView {...p.write} />
        ) : p.thread ? (
          <ThreadView {...p.thread} />
        ) : (
          <Pane pane={p.pane} />
        )}
        <InboxToasts {...p} aboveTabs offset={dock > 0 ? dock : undefined} />
      </DockLift.Provider>
    );
  }
  const thread = p.thread;
  return (
    <InboxSection
      {...p}
      list={<Pane pane={p.pane} />}
      detail={
        p.write ? <WriteView {...p.write} /> : thread ? <ThreadView {...thread} /> : undefined
      }
      person={
        thread && !p.write ? (
          <InboxPersonPane
            person={thread.person}
            onNote={() => thread.composer.onMode('note')}
            onEmail={() => thread.composer.onMode('reply')}
          />
        ) : undefined
      }
    />
  );
}

/**
 * The Inbox with the shell around it: the tab bar on a phone (none on a thread, which fills the
 * screen), the compact rail on a tablet, and the one column with the Inbox's views on a computer.
 */
export function ShellInboxView(p: InboxScreenProps & ShellProps & { rail: SectionViews }) {
  const size = useSize();
  if (size === 'phone' && (p.thread || p.write)) return <InboxScreenView {...p} />;
  return (
    <AppShell
      current="inbox"
      balance={p.balance}
      workspace={p.workspace}
      onSelect={p.onSelect}
      views={p.rail}
    >
      <InboxScreenView {...p} />
    </AppShell>
  );
}
