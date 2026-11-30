/**
 * The sections inside the app shell, as views a scene can name: each is a section's screen with the
 * tab bar (phone) or the side rail (tablet, computer) around it, so the scenes show the structure of
 * `plan/structure.md` at each frame. The prototype's app (`prototype/`) composes the same pieces.
 */
import { AddMoneyView, type AddMoneyViewProps } from './AddMoneyView.tsx';
import { AppShell, type Section, type ShellWorkspace } from './AppShell.tsx';
import { BalanceView, type BalanceViewProps } from './BalanceView.tsx';
import { BusinessView, type BusinessViewProps } from './BusinessView.tsx';
import { ConsentView, type ConsentViewProps } from './ConsentView.tsx';
import { DomainView, type DomainViewProps } from './DomainView.tsx';
import { ForwardView, type ForwardViewProps } from './ForwardView.tsx';
import { HomeView, type HomeViewProps } from './HomeView.tsx';
import { ImportSourceView, type ImportSourceViewProps } from './ImportSourceView.tsx';
import { LinesView, type LinesViewProps } from './LinesView.tsx';
import { LineView, type LineViewProps } from './LineView.tsx';
import { MoreView, type MoreViewProps } from './MoreView.tsx';
import { PeopleSection } from './PeopleSection.tsx';
import { PeopleView, type PeopleViewProps } from './PeopleView.tsx';
import { PersonView, type PersonViewProps } from './PersonView.tsx';
import { SectionEmptyView, type SectionEmptyViewProps } from './SectionEmptyView.tsx';
import { useSize } from './size.tsx';
import { WorkspacesView, type WorkspacesViewProps } from './WorkspacesView.tsx';

/** What the shell around a section needs. */
export interface ShellProps {
  /** For the rail's footer on a computer, formatted with `Intl`. */
  balance: string;
  onSelect: (section: Section) => void;
  /** The workspace open, heading the rail (C-126). */
  workspace?: ShellWorkspace;
}

export function ShellHomeView(p: HomeViewProps & ShellProps) {
  return (
    <AppShell
      current="home"
      balance={p.balance}
      balanceLevel={p.balanceLevel}
      workspace={p.workspace}
      onSelect={p.onSelect}
    >
      <HomeView {...p} />
    </AppShell>
  );
}

/** People: the list, and a person pushed (phone) or beside it (tablet, computer) when chosen. */
export function ShellPeopleView(p: PeopleViewProps & ShellProps & { person?: PersonViewProps }) {
  const size = useSize();
  const { person, balance, workspace, onSelect, ...list } = p;
  return (
    <AppShell current="people" balance={balance} workspace={workspace} onSelect={onSelect}>
      <PeopleSection
        list={<PeopleView {...list} />}
        detail={
          person ? (
            <PersonView {...person} onBack={size === 'phone' ? person.onBack : undefined} />
          ) : undefined
        }
      />
    </AppShell>
  );
}

/** One person, pushed over People: the back button and the tab bar (phone) around it. */
export function ShellPersonView(p: PersonViewProps & ShellProps) {
  return (
    <AppShell current="people" balance={p.balance} workspace={p.workspace} onSelect={p.onSelect}>
      <PersonView {...p} />
    </AppShell>
  );
}

/** Who agreed, pushed over People. */
export function ShellConsentView(p: ConsentViewProps & ShellProps) {
  return (
    <AppShell current="people" balance={p.balance} workspace={p.workspace} onSelect={p.onSelect}>
      <ConsentView {...p} />
    </AppShell>
  );
}

export function ShellMoreView(p: MoreViewProps & ShellProps) {
  return (
    <AppShell current="more" balance={p.balance} workspace={p.workspace} onSelect={p.onSelect}>
      <MoreView {...p} />
    </AppShell>
  );
}

/** Inbox or Reaches: a section not built yet, with a calm empty state. */
export function ShellSectionView(
  p: SectionEmptyViewProps & ShellProps & { current: 'inbox' | 'reaches' },
) {
  return (
    <AppShell current={p.current} balance={p.balance} workspace={p.workspace} onSelect={p.onSelect}>
      <SectionEmptyView {...p} />
    </AppShell>
  );
}

/** Lines, pushed from More. */
export function ShellLinesView(p: LinesViewProps & ShellProps) {
  return (
    <AppShell current="more" balance={p.balance} workspace={p.workspace} onSelect={p.onSelect}>
      <LinesView {...p} />
    </AppShell>
  );
}

/**
 * Keep using Gmail or Outlook (C-099), a task over Lines: a sheet on a tablet or computer, full
 * screen with no tab bar on a phone.
 */
export function ShellForwardView(p: ForwardViewProps & ShellProps & { behind: LinesViewProps }) {
  const size = useSize();
  if (size === 'phone') return <ForwardView {...p} />;
  return (
    <AppShell current="more" balance={p.balance} workspace={p.workspace} onSelect={p.onSelect}>
      <LinesView {...p.behind} />
      <ForwardView {...p} />
    </AppShell>
  );
}

/** One line, pushed over Lines. */
export function ShellLineView(p: LineViewProps & ShellProps) {
  return (
    <AppShell current="more" balance={p.balance} workspace={p.workspace} onSelect={p.onSelect}>
      <LineView {...p} />
    </AppShell>
  );
}

/** Balance, pushed from More. */
export function ShellBalanceView(p: BalanceViewProps & ShellProps) {
  return (
    <AppShell
      current="more"
      balance={p.balance}
      balanceLevel={p.level}
      workspace={p.workspace}
      onSelect={p.onSelect}
    >
      <BalanceView {...p} />
    </AppShell>
  );
}

/** Add money, pushed from the balance. */
export function ShellAddMoneyView(p: AddMoneyViewProps & ShellProps) {
  return (
    <AppShell current="more" balance={p.balance} workspace={p.workspace} onSelect={p.onSelect}>
      <AddMoneyView {...p} />
    </AppShell>
  );
}

/** Your business, pushed from More. */
export function ShellBusinessView(p: BusinessViewProps & ShellProps) {
  return (
    <AppShell current="more" balance={p.balance} workspace={p.workspace} onSelect={p.onSelect}>
      <BusinessView {...p} />
    </AppShell>
  );
}

/** The workspaces, pushed from More or opened from the rail's head (C-126). */
export function ShellWorkspacesView(p: WorkspacesViewProps & ShellProps) {
  return (
    <AppShell current="more" balance={p.balance} workspace={p.workspace} onSelect={p.onSelect}>
      <WorkspacesView {...p} />
    </AppShell>
  );
}

/**
 * Bringing people in, over People: on a tablet or computer a centered sheet over the section; on a
 * phone the task alone, full screen, with no tab bar.
 */
export function ShellImportTaskView(
  p: ShellProps & { behind: PeopleViewProps; task: ImportSourceViewProps },
) {
  const size = useSize();
  if (size === 'phone') return <ImportSourceView {...p.task} />;
  return (
    <AppShell current="people" balance={p.balance} workspace={p.workspace} onSelect={p.onSelect}>
      <PeopleSection list={<PeopleView {...p.behind} />} />
      <ImportSourceView {...p.task} />
    </AppShell>
  );
}

/** Your address, over More: a sheet on a tablet or computer, full screen on a phone. */
export function ShellDomainTaskView(
  p: ShellProps & { behind: MoreViewProps; task: DomainViewProps },
) {
  const size = useSize();
  if (size === 'phone') return <DomainView {...p.task} />;
  return (
    <AppShell current="more" balance={p.balance} workspace={p.workspace} onSelect={p.onSelect}>
      <MoreView {...p.behind} />
      <DomainView {...p.task} />
    </AppShell>
  );
}
