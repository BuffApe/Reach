// The admin views the prototype's scenes show, by name (prototype/scenes.ts), e.g.:
// export { OrdersView } from '../OrdersScreen.tsx';
// The design system's showcase (design/showcase.ts): a view per BuffCore admin component.

import {
  OverviewView as BuffCoreOverview,
  StatusView as BuffCoreStatus,
} from '@buffcore/admin-shell/prototype';
import { MoneyView as Money } from '../MoneyView.tsx';
import { SendingView as Sending } from '../SendingView.tsx';
import { WorkspacesView as Workspaces } from '../WorkspacesView.tsx';
import { inConsole } from './InConsole.tsx';
import { OverviewWithPanels as Overview } from './OverviewWithPanels.tsx';
import { WorkspacePage as Workspace } from './WorkspacePage.tsx';

// The console as Reach's staff meet it (C-127): its rail, and Overview, where it opens; and
// Operations › Status, where Reach's own lines sit beside BuffCore's (C-131). Every console page is
// drawn whole, in the bar and the rail (CONSOLE-22); the rail's own scenes draw themselves.
export { RailScene } from '@buffcore/admin-shell/prototype';
export * from '@buffcore/admin-shell/showcase';
export { ReachView as ReachViewExtension } from 'reach-extension/admin';
export { WorkspaceBalanceView } from '../WorkspaceBalanceView.tsx';
export { WorkspaceLinesView } from '../WorkspaceLinesView.tsx';
export const OverviewView = inConsole(BuffCoreOverview, 'overview');
export const StatusView = inConsole(BuffCoreStatus, 'status');
// Money in the console (C-129): top-ups, what Reach earns, and the refund dialog over it.
export const MoneyView = inConsole(Money, 'money');
// Sending health (C-130): every workspace's last 7 days, worst first.
export const SendingView = inConsole(Sending, 'sending');
export const WorkspacesView = inConsole(Workspaces, 'workspaces');
// Overview with Reach's panels: the services Reach depends on (C-131).
export const OverviewWithPanels = inConsole(Overview, 'overview');
// A workspace's page around its Lines, Balance, Money or Sending tab: BuffCore's account page (C-128).
export const WorkspacePage = inConsole(Workspace, 'accounts');
