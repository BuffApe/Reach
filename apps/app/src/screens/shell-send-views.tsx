/** Telling her beta users something (C-013 to C-016) inside the app shell, in Reaches, as views a scene can name. */
import { AppShell } from './AppShell.tsx';
import { SendView, type SendViewProps } from './SendView.tsx';
import type { ShellProps } from './shell-views.tsx';
import { useSize } from './size.tsx';
import { UpdateCardView, type UpdateCardViewProps } from './UpdateCardView.tsx';
import { UpdatePeopleView, type UpdatePeopleViewProps } from './UpdatePeopleView.tsx';
import { UpdateResultsView, type UpdateResultsViewProps } from './UpdateResultsView.tsx';
import { UpdateView, type UpdateViewProps } from './UpdateView.tsx';

/** What to tell people, the top of Reaches. */
export function ShellSendView(p: SendViewProps & ShellProps) {
  return (
    <AppShell current="reaches" balance={p.balance} workspace={p.workspace} onSelect={p.onSelect}>
      <SendView {...p} />
    </AppShell>
  );
}

/** The AI's draft, a task over Reaches: full screen on a phone, with no tab bar. */
export function ShellUpdateView(p: UpdateViewProps & ShellProps) {
  if (useSize() === 'phone') return <UpdateView {...p} />;
  return (
    <AppShell current="reaches" balance={p.balance} workspace={p.workspace} onSelect={p.onSelect}>
      <UpdateView {...p} />
    </AppShell>
  );
}

/** The update's card with its checks, pushed over the draft: full screen on a phone, no tab bar. */
export function ShellUpdateCardView(p: UpdateCardViewProps & ShellProps) {
  if (useSize() === 'phone') return <UpdateCardView {...p} />;
  return (
    <AppShell current="reaches" balance={p.balance} workspace={p.workspace} onSelect={p.onSelect}>
      <UpdateCardView {...p} />
    </AppShell>
  );
}

/** The people behind a count, pushed over the card or the results: on a phone, no tab bar. */
export function ShellUpdatePeopleView(p: UpdatePeopleViewProps & ShellProps) {
  if (useSize() === 'phone') return <UpdatePeopleView {...p} />;
  return (
    <AppShell current="reaches" balance={p.balance} workspace={p.workspace} onSelect={p.onSelect}>
      <UpdatePeopleView {...p} />
    </AppShell>
  );
}

/** The results the next day. */
export function ShellUpdateResultsView(p: UpdateResultsViewProps & ShellProps) {
  return (
    <AppShell current="reaches" balance={p.balance} workspace={p.workspace} onSelect={p.onSelect}>
      <UpdateResultsView {...p} />
    </AppShell>
  );
}
