/** Playbooks (C-033) inside the app shell, as views a scene can name. */
import { AppShell } from './AppShell.tsx';
import { PlaybooksView, type PlaybooksViewProps } from './PlaybooksView.tsx';
import { PlaybookView, type PlaybookViewProps } from './PlaybookView.tsx';
import type { ShellProps } from './shell-views.tsx';

export function ShellPlaybooksView(p: PlaybooksViewProps & ShellProps) {
  return (
    <AppShell current="reaches" balance={p.balance} workspace={p.workspace} onSelect={p.onSelect}>
      <PlaybooksView {...p} />
    </AppShell>
  );
}

export function ShellPlaybookView(p: PlaybookViewProps & ShellProps) {
  return (
    <AppShell current="reaches" balance={p.balance} workspace={p.workspace} onSelect={p.onSelect}>
      <PlaybookView {...p} />
    </AppShell>
  );
}
