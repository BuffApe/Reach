import { Page, Tabs } from '@buffcore/admin-shell';
import { useT } from '@buffcore/i18n/react';
import { OwnersOnly, type OwnersTab } from '../OwnersOnly.tsx';
import { WorkspaceBalanceView, type WorkspaceBalanceViewProps } from '../WorkspaceBalanceView.tsx';
import { WorkspaceLinesView, type WorkspaceLinesViewProps } from '../WorkspaceLinesView.tsx';
import { WorkspaceMoneyView, type WorkspaceMoneyViewProps } from '../WorkspaceMoneyView.tsx';
import { WorkspaceSendingView, type WorkspaceSendingViewProps } from '../WorkspaceSendingView.tsx';

/** The account page's tabs as a workspace shows them: BuffCore's Details first, then Reach's. */
type Tab = 'details' | 'lines' | 'balance' | 'money' | 'sending' | 'devices' | 'privacy';

export interface WorkspacePageProps {
  /** The workspace's name: the page's title. */
  name: string;
  tab: 'lines' | 'balance' | 'money' | 'sending';
  lines?: WorkspaceLinesViewProps;
  balance?: WorkspaceBalanceViewProps;
  /** Its top-ups and refunds (C-129). */
  money?: WorkspaceMoneyViewProps;
  /** Its last 7 days of sending, and its pause (C-130). */
  sending?: WorkspaceSendingViewProps;
  /** An operator who isn't an Owner opened an Owner's tab: one line says so (C-125). */
  ownersOnly?: OwnersTab;
}

/**
 * A workspace's page in the prototype (C-128): BuffCore's account page, a Page with the audit line
 * and its tabs, around Reach's Lines, Balance, Money or Sending tab. The console draws the real one (BuffCore's
 * AccountScreen, with the product's tabs from `people.accountTabs`); this frame is only so a scene
 * shows whose lines and whose money are open. The page's audit line is the only one.
 */
export function WorkspacePage(p: WorkspacePageProps) {
  const t = useT();
  const tabs: readonly (readonly [Tab, string])[] = [
    ['details', t('admin.people.details')],
    ['lines', t('admin.reach.workspace.lines.title')],
    ['balance', t('admin.reach.workspace.balance.title')],
    ['money', t('admin.reach.workspace.money.title')],
    ['sending', t('admin.reach.workspace.sending.title')],
    ['devices', t('admin.people.tabs.devices')],
    ['privacy', t('admin.people.tabs.privacy')],
  ];
  return (
    <Page title={p.name} crumbs={[t('admin.reach.workspaces.title')]} audit>
      <div style={{ display: 'grid', gap: 'var(--space-4)' }}>
        <Tabs tabs={tabs} value={p.tab} label={p.name} />
        {p.ownersOnly && p.tab === p.ownersOnly ? <OwnersOnly tab={p.ownersOnly} /> : null}
        {p.tab === 'lines' && p.lines ? <WorkspaceLinesView {...p.lines} /> : null}
        {p.tab === 'balance' && p.balance ? <WorkspaceBalanceView {...p.balance} /> : null}
        {p.tab === 'money' && p.money ? <WorkspaceMoneyView {...p.money} /> : null}
        {p.tab === 'sending' && p.sending ? <WorkspaceSendingView {...p.sending} /> : null}
      </div>
    </Page>
  );
}
