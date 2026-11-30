/** The updates sent once (C-036) inside the app shell, as a view a scene can name. */
import { AppShell } from './AppShell.tsx';
import { OnceView, type OnceViewProps } from './OnceView.tsx';
import type { ShellProps } from './shell-views.tsx';

export function ShellOnceView(p: OnceViewProps & ShellProps) {
  return (
    <AppShell current="reaches" balance={p.balance} workspace={p.workspace} onSelect={p.onSelect}>
      <OnceView {...p} />
    </AppShell>
  );
}
