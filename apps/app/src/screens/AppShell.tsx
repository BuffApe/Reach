import { useT } from '@buffcore/i18n/react';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { SideRail } from '../../../../design/components/SideRail.tsx';
import { type NavItem, TabBar } from '../../../../design/components/TabBar.tsx';
import { useInboxGroups, useInboxTeam } from './inbox-rail.ts';
import type { InboxMate, InboxPlace } from './inbox-types.ts';
import { SizeRoot, useSize } from './size.tsx';
import { TaskTabs } from './task-tabs.tsx';

/** The five sections, in the order and words of `plan/structure.md`. */
export type Section = 'home' | 'people' | 'inbox' | 'reaches' | 'more';

export interface AppShellProps {
  /** The section the person is in. */
  current: Section;
  /** What is left to spend, formatted with `Intl`: shown at the bottom of the rail on a computer. */
  balance: string;
  /** Running low or at zero: the rail's foot says so beside the balance (HOME-04). */
  balanceLevel?: 'ok' | 'low' | 'zero';
  onSelect: (section: Section) => void;
  /** The workspace open (C-126): it heads the rail on a tablet and a computer. Left out, "Reach". */
  workspace?: ShellWorkspace;
  /**
   * The section's own views (the Inbox's, Q18): on a computer they join the one column under the
   * five sections, with search, the pen and the team. A phone lists them on the section's top
   * screen, and a tablet in the list pane, so the shell leaves them out there.
   */
  views?: SectionViews;
  /** A screen that fills the whole phone (an open conversation): no tab bar under it. */
  bare?: boolean;
  /** The section's screen. */
  children: ReactNode;
}

/** The workspace open, and the way to the others when there is one to switch to. */
export interface ShellWorkspace {
  name: string;
  /** Opens the workspaces; left out when there is only one, so the rail's head only names it. */
  onSwitch?: () => void;
}

/** A section's views in the column: its places, the one open, and the tools and team beside them. */
export interface SectionViews {
  places: readonly InboxPlace[];
  current: string;
  onPlace: (key: string) => void;
  onSearch: () => void;
  /** The pen: write something new ("New email"). */
  onNew: () => void;
  team?: readonly InboxMate[];
}

/** The five sections with their icons and words, through `t()`. */
export function useSections(): NavItem[] {
  const t = useT();
  return [
    { key: 'home', icon: 'house', label: t('design.nav.home') },
    { key: 'people', icon: 'user', label: t('design.nav.people') },
    { key: 'inbox', icon: 'inbox', label: t('design.nav.inbox') },
    { key: 'reaches', icon: 'broadcast', label: t('design.nav.reaches') },
    { key: 'more', icon: 'grid', label: t('design.nav.more') },
  ];
}

/**
 * Where the five sections live (plan/structure.md): the tab bar under the screen on a phone, the
 * side rail at the start edge on a tablet (compact) and, on a computer, the views column on the
 * canvas (wide, with the balance at its foot). It lays out for the room it has, measured (SYS-14).
 */
export function AppShell(p: AppShellProps) {
  return (
    <SizeRoot>
      <Shell {...p} />
    </SizeRoot>
  );
}

function Shell(p: AppShellProps) {
  const { current, balance, onSelect, views, bare, children } = p;
  const t = useT();
  const size = useSize();
  const items = useSections();
  const viewGroups = useInboxGroups(views?.places ?? []);
  const team = useInboxTeam(views?.team ?? []);
  const isSection = (key: string) => items.some((item) => item.key === key);
  const select = (key: string) => (isSection(key) ? onSelect(key as Section) : views?.onPlace(key));
  if (size === 'phone') {
    return (
      <View style={styles.column}>
        <TaskTabs tabs={bare ? null : <TabBar items={items} current={current} onSelect={select} />}>
          <View style={styles.fill}>{children}</View>
        </TaskTabs>
      </View>
    );
  }
  const wide = size === 'desktop';
  const withViews = wide && views;
  return (
    <View style={styles.row}>
      <SideRail
        business={p.workspace?.name ?? t('design.nav.name')}
        onBusiness={p.workspace?.onSwitch}
        groups={[{ key: 'sections', items }, ...(withViews ? viewGroups : [])]}
        // The one chip is the view's; its section is marked in ink alone (SYS-11).
        current={withViews ? views.current : current}
        section={withViews ? current : undefined}
        width={wide ? 'wide' : 'compact'}
        onSelect={select}
        searchLabel={withViews ? t('app.inbox.search') : undefined}
        onSearch={views?.onSearch}
        newLabel={withViews ? t('app.inbox.new') : undefined}
        onNew={views?.onNew}
        teamHead={withViews ? t('app.inbox.team') : undefined}
        team={withViews ? team : undefined}
        balanceLabel={t('app.balance')}
        balance={wide ? balance : undefined}
        balanceHint={
          p.balanceLevel && p.balanceLevel !== 'ok'
            ? t(`app.balance.hint.${p.balanceLevel}`)
            : undefined
        }
      />
      <View style={styles.fill}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create(() => ({
  column: { flex: 1 },
  row: { flex: 1, flexDirection: 'row' },
  fill: { flex: 1, minWidth: 0, minHeight: 0 },
}));
