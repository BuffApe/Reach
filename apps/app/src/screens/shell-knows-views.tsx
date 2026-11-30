/** What Reach knows (C-030) inside the app shell, as views a scene can name; pushed from More. */
import { AppShell } from './AppShell.tsx';
import { KnowsFactView, type KnowsFactViewProps } from './KnowsFactView.tsx';
import { KnowsItemView, type KnowsItemViewProps } from './KnowsItemView.tsx';
import { KnowsView, type KnowsViewProps } from './KnowsView.tsx';
import type { ShellProps } from './shell-views.tsx';

export function ShellKnowsView(p: KnowsViewProps & ShellProps) {
  return (
    <AppShell current="more" balance={p.balance} workspace={p.workspace} onSelect={p.onSelect}>
      <KnowsView {...p} />
    </AppShell>
  );
}

export function ShellKnowsItemView(p: KnowsItemViewProps & ShellProps) {
  return (
    <AppShell current="more" balance={p.balance} workspace={p.workspace} onSelect={p.onSelect}>
      <KnowsItemView {...p} />
    </AppShell>
  );
}

export function ShellKnowsFactView(p: KnowsFactViewProps & ShellProps) {
  return (
    <AppShell current="more" balance={p.balance} workspace={p.workspace} onSelect={p.onSelect}>
      <KnowsFactView {...p} />
    </AppShell>
  );
}
