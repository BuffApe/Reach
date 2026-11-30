/** Alerts (C-024) inside the app shell, as a view a scene can name; pushed from More. */
import { AlertsView, type AlertsViewProps } from './AlertsView.tsx';
import { AppShell } from './AppShell.tsx';
import type { ShellProps } from './shell-views.tsx';

export function ShellAlertsView(p: AlertsViewProps & ShellProps) {
  return (
    <AppShell current="more" balance={p.balance} workspace={p.workspace} onSelect={p.onSelect}>
      <AlertsView {...p} />
    </AppShell>
  );
}
