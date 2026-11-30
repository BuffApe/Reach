/** Team (C-072) inside the app shell, as views a scene can name; pushed from More. */
import { AppShell } from './AppShell.tsx';
import type { ShellProps } from './shell-views.tsx';
import { TeamInviteView, type TeamInviteViewProps } from './TeamInviteView.tsx';
import { TeamPersonView, type TeamPersonViewProps } from './TeamPersonView.tsx';
import { TeamSentView, type TeamSentViewProps } from './TeamSentView.tsx';
import { TeamView, type TeamViewProps } from './TeamView.tsx';

export function ShellTeamView(p: TeamViewProps & ShellProps) {
  return (
    <AppShell current="more" balance={p.balance} workspace={p.workspace} onSelect={p.onSelect}>
      <TeamView {...p} />
    </AppShell>
  );
}

export function ShellTeamInviteView(p: TeamInviteViewProps & ShellProps) {
  return (
    <AppShell current="more" balance={p.balance} workspace={p.workspace} onSelect={p.onSelect}>
      <TeamInviteView {...p} />
    </AppShell>
  );
}

export function ShellTeamSentView(p: TeamSentViewProps & ShellProps) {
  return (
    <AppShell current="more" balance={p.balance} workspace={p.workspace} onSelect={p.onSelect}>
      <TeamSentView {...p} />
    </AppShell>
  );
}

export function ShellTeamPersonView(p: TeamPersonViewProps & ShellProps) {
  return (
    <AppShell current="more" balance={p.balance} workspace={p.workspace} onSelect={p.onSelect}>
      <TeamPersonView {...p} />
    </AppShell>
  );
}
