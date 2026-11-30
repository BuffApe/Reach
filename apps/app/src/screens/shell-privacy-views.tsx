/** Privacy (C-042) inside the app shell, as views a scene can name; pushed from More. */
import { AppShell } from './AppShell.tsx';
import { PrivacyFindView, type PrivacyFindViewProps } from './PrivacyFindView.tsx';
import { PrivacyPersonView, type PrivacyPersonViewProps } from './PrivacyPersonView.tsx';
import { PrivacyView, type PrivacyViewProps } from './PrivacyView.tsx';
import type { ShellProps } from './shell-views.tsx';

export function ShellPrivacyView(p: PrivacyViewProps & ShellProps) {
  return (
    <AppShell current="more" balance={p.balance} workspace={p.workspace} onSelect={p.onSelect}>
      <PrivacyView {...p} />
    </AppShell>
  );
}

export function ShellPrivacyFindView(p: PrivacyFindViewProps & ShellProps) {
  return (
    <AppShell current="more" balance={p.balance} workspace={p.workspace} onSelect={p.onSelect}>
      <PrivacyFindView {...p} />
    </AppShell>
  );
}

export function ShellPrivacyPersonView(p: PrivacyPersonViewProps & ShellProps) {
  return (
    <AppShell current="more" balance={p.balance} workspace={p.workspace} onSelect={p.onSelect}>
      <PrivacyPersonView {...p} />
    </AppShell>
  );
}
