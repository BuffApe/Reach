/**
 * More's three cards (PEOPLE-16), as words and glyphs: the workspace (its business, its own
 * address, lines, postal address, layouts), you and your team (Team, Alerts), and Reach itself
 * (balance, what it knows, the AI, privacy, settings). A row whose screen isn't built is left out,
 * and a card with no rows with it. Pure: no React.
 */
import type { T } from '@buffcore/i18n';
import type { IconName } from '@buffcore/ui';
import type { MenuItem } from '../../../../design/components/MenuRows.tsx';
import type { MoreViewProps } from './MoreView.tsx';

export interface MoreGroup {
  id: 'workspace' | 'team' | 'reach';
  title: string;
  items: MenuItem[];
}

/** A row, when its screen is there to open. */
function row(
  id: string,
  icon: IconName,
  label: string,
  onPress: (() => void) | undefined,
  rest: Partial<MenuItem> = {},
): MenuItem[] {
  return onPress ? [{ id, icon, label, onPress, ...rest }] : [];
}

/**
 * Her own address: connected (a check and the word), needs new records, skipped, not yet, or from
 * the server's address on a server that sends only from its own (C-144), a word alone.
 */
function addressRow(t: T, p: MoreViewProps): MenuItem[] {
  const team = p.workspaceName;
  return row(
    'address',
    'shield-check',
    team ? t('app.more.address.team', { workspace: team }) : t('app.more.address'),
    p.onAddress,
    {
      help:
        p.address === 'server'
          ? t('app.more.addressHelp.server')
          : t(team ? 'app.more.addressHelp.team' : 'app.more.addressHelp'),
      status: { word: t(`app.more.address.${p.address}`), done: p.address === 'ready' },
    },
  );
}

/** The workspace's own things: what is set up once for everyone on it. */
function workspaceItems(t: T, p: MoreViewProps): MenuItem[] {
  const team = Boolean(p.workspaceName);
  return [
    ...row(
      'business',
      'globe',
      t(team ? 'app.more.business.team' : 'app.more.business'),
      p.onBusiness,
      p.business ? { help: p.business } : {},
    ),
    ...addressRow(t, p),
    ...row('lines', 'mail', t('app.more.lines'), p.onLines, { help: t('app.more.linesHelp') }),
    ...row('postal', 'map', t('app.more.postal'), p.onPostal, {
      help: t('app.more.postalHelp'),
      status: {
        word: t(p.postalSaved ? 'app.postal.state.saved' : 'app.postal.state.none'),
        done: Boolean(p.postalSaved),
      },
    }),
    ...row('look', 'file-text', t('app.look.title'), p.onLook, { help: t('app.look.moreHelp') }),
  ];
}

export function moreGroups(t: T, p: MoreViewProps): MoreGroup[] {
  const groups: MoreGroup[] = [
    {
      id: 'workspace',
      title: t(p.workspaceName ? 'app.more.group.workspaceTeam' : 'app.more.group.workspace'),
      items: workspaceItems(t, p),
    },
    {
      id: 'team',
      title: t('app.more.group.team'),
      items: [
        ...row('team', 'users', t('app.more.team'), p.onTeam, { help: t('app.more.teamHelp') }),
        ...row('alerts', 'bell', t('app.alerts.title'), p.onAlerts, {
          help: t('app.more.alertsHelp'),
        }),
      ],
    },
    {
      id: 'reach',
      title: t('app.more.group.reach'),
      items: [
        ...row('balance', 'credit-card', t('app.more.balance'), p.onBalance, {
          help: t('app.more.balanceHelp'),
          value: p.balance,
        }),
        ...row('knows', 'book-open', t('app.more.knows'), p.onKnows, {
          help: t('app.more.knowsHelp'),
        }),
        ...row('ai', 'sliders-horizontal', t('app.more.ai'), p.onAi, {
          help: t('app.more.aiHelp'),
        }),
        ...row('privacy', 'lock', t('app.more.privacy'), p.onPrivacy, {
          help: t('app.more.privacyHelp'),
        }),
        ...row('settings', 'settings', t('app.more.settings'), p.onSettings, {
          help: t('app.more.settingsHelp'),
        }),
      ],
    },
  ];
  return groups.filter((g) => g.items.length > 0);
}
