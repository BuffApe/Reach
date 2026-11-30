// What reach gives the console's shell: its strings and extensions. Its own file so a test can
// build these exact options (options.test.ts); main.tsx adds the server's addresses.
import type { AdminOptions, ConsoleSettings } from '@buffcore/admin-shell';
import product from '../../../buffcore.config.ts';
import { theme } from '../../../design/theme.ts';
import { extensions } from './extensions.gen.ts';
import en from './i18n/en.ts';
import es from './i18n/es.json' with { type: 'json' };
import { MoneyScreen } from './MoneyScreen.tsx';
import { ProvidersPanel } from './ProvidersPanel.tsx';
import { SendingScreen } from './SendingScreen.tsx';
import { WorkspaceMoneyTab } from './WorkspaceMoneyTab.tsx';
import { WorkspaceSendingTab } from './WorkspaceSendingTab.tsx';
import { WorkspacesScreen } from './WorkspacesScreen.tsx';
import { WorkspaceBalanceTab, WorkspaceLinesTab } from './WorkspaceTabs.tsx';

/**
 * The console's options, around the addresses and environment the server gives it. The console is
 * Reach's staff's (C-127): it has no Home and no Lines of its own, those are Maya's, in the app,
 * and it opens on BuffCore's Overview (no `home`). Add sections here only for what the staff need:
 * { key, label, items: [{ key, path, label, icon, roles, screen }] } (the ape-admin-screen skill)
 *
 * Workspaces (C-128) is the staff's list of every business on Reach, by name; BuffCore's Accounts
 * stays beside it for the account itself (its members, devices and privacy by display ID). A
 * workspace opens on that account's page, where Reach's Lines and Balance are two more tabs.
 */
export const consoleOptions = (settings: ConsoleSettings): AdminOptions => ({
  ...settings,
  // Its name, not its key, on sign-in (CONSOLE-21); the bar's name is still BuffCore's key.
  product: { ...product, displayName: 'Reach' },
  theme,
  sections: [
    {
      key: 'workspaces',
      items: [
        {
          key: 'workspaces',
          path: '/workspaces',
          label: 'admin.reach.workspaces.title',
          icon: 'users',
          roles: ['owner'],
          // The owners' names and emails are contact data: the list is a named, audited read.
          audit: true,
          screen: WorkspacesScreen,
        },
        {
          // The money that comes in and what Reach earns on it (C-129), under Workspaces.
          key: 'money',
          path: '/money',
          label: 'admin.reach.money.title',
          icon: 'credit-card',
          roles: ['owner'],
          // The owners' names are contact data: the list is a named, audited read.
          audit: true,
          screen: MoneyScreen,
        },
        {
          // Which workspace is hurting Reach's sending, before Amazon SES reviews the account (C-130). Both read:
          // the Owner and Support roles; only an Owner pauses. The owners' names are contact data: audited.
          key: 'sending',
          path: '/sending',
          label: 'admin.reach.sending.title',
          icon: 'send',
          roles: ['owner', 'support'],
          audit: true,
          screen: SendingScreen,
        },
      ],
    },
  ],
  people: {
    accountTabs: [
      { key: 'lines', label: 'admin.reach.workspace.lines.title', screen: WorkspaceLinesTab },
      { key: 'balance', label: 'admin.reach.workspace.balance.title', screen: WorkspaceBalanceTab },
      // Its top-ups and refunds, when first, with the zone named (C-129).
      { key: 'money', label: 'admin.reach.workspace.money.title', screen: WorkspaceMoneyTab },
      // Reach's own Pause and Resume sit here, for the Owner (C-130).
      { key: 'sending', label: 'admin.reach.workspace.sending.title', screen: WorkspaceSendingTab },
    ],
  },
  // The services Reach depends on (C-131), below BuffCore's own Status card: the Owners'.
  overview: [{ key: 'providers', title: 'admin.reach.providers.title', Panel: ProvidersPanel }],
  catalogs: [{ en, es }],
  // The extensions' sections (`ape add` writes the list).
  extensions,
});
