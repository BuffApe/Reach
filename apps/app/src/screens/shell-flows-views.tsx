/** Flows, templates, and layouts and signatures (C-068, C-069, C-088) inside the app shell, as views a scene can name. */
import { AppShell } from './AppShell.tsx';
import { FlowNewView, type FlowNewViewProps } from './FlowNewView.tsx';
import { FlowPeopleView, type FlowPeopleViewProps } from './FlowPeopleView.tsx';
import { FlowsView, type FlowsViewProps } from './FlowsView.tsx';
import { FlowView, type FlowViewProps } from './FlowView.tsx';
import { LookItemView, type LookItemViewProps } from './LookItemView.tsx';
import { LookView, type LookViewProps } from './LookView.tsx';
import type { ShellProps } from './shell-views.tsx';
import { TemplatesView, type TemplatesViewProps } from './TemplatesView.tsx';
import { TemplateView, type TemplateViewProps } from './TemplateView.tsx';

export function ShellFlowsView(p: FlowsViewProps & ShellProps) {
  return (
    <AppShell current="reaches" balance={p.balance} workspace={p.workspace} onSelect={p.onSelect}>
      <FlowsView {...p} />
    </AppShell>
  );
}

export function ShellFlowView(p: FlowViewProps & ShellProps) {
  return (
    <AppShell current="reaches" balance={p.balance} workspace={p.workspace} onSelect={p.onSelect}>
      <FlowView {...p} />
    </AppShell>
  );
}

export function ShellFlowPeopleView(p: FlowPeopleViewProps & ShellProps) {
  return (
    <AppShell current="reaches" balance={p.balance} workspace={p.workspace} onSelect={p.onSelect}>
      <FlowPeopleView {...p} />
    </AppShell>
  );
}

export function ShellFlowNewView(p: FlowNewViewProps & ShellProps) {
  return (
    <AppShell current="reaches" balance={p.balance} workspace={p.workspace} onSelect={p.onSelect}>
      <FlowNewView {...p} />
    </AppShell>
  );
}

export function ShellTemplatesView(p: TemplatesViewProps & ShellProps) {
  return (
    <AppShell current="reaches" balance={p.balance} workspace={p.workspace} onSelect={p.onSelect}>
      <TemplatesView {...p} />
    </AppShell>
  );
}

export function ShellTemplateView(p: TemplateViewProps & ShellProps) {
  return (
    <AppShell current="reaches" balance={p.balance} workspace={p.workspace} onSelect={p.onSelect}>
      <TemplateView {...p} />
    </AppShell>
  );
}

export function ShellLookView(p: LookViewProps & ShellProps) {
  return (
    <AppShell current="more" balance={p.balance} workspace={p.workspace} onSelect={p.onSelect}>
      <LookView {...p} />
    </AppShell>
  );
}

export function ShellLookItemView(p: LookItemViewProps & ShellProps) {
  return (
    <AppShell current="more" balance={p.balance} workspace={p.workspace} onSelect={p.onSelect}>
      <LookItemView {...p} />
    </AppShell>
  );
}
