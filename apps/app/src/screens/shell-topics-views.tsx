/** Topics (C-059) and the postal address (C-063) inside the app shell, as views a scene can name. */
import { AppShell } from './AppShell.tsx';
import { LimitsView, type LimitsViewProps } from './LimitsView.tsx';
import { PostalView, type PostalViewProps } from './PostalView.tsx';
import type { ShellProps } from './shell-views.tsx';
import { TopicAddView, type TopicAddViewProps } from './TopicAddView.tsx';
import { TopicsView, type TopicsViewProps } from './TopicsView.tsx';
import { TopicView, type TopicViewProps } from './TopicView.tsx';

/** Topics, pushed from People. */
export function ShellTopicsView(p: TopicsViewProps & ShellProps) {
  return (
    <AppShell current="people" balance={p.balance} workspace={p.workspace} onSelect={p.onSelect}>
      <TopicsView {...p} />
    </AppShell>
  );
}

/** One topic, pushed over Topics. */
export function ShellTopicView(p: TopicViewProps & ShellProps) {
  return (
    <AppShell current="people" balance={p.balance} workspace={p.workspace} onSelect={p.onSelect}>
      <TopicView {...p} />
    </AppShell>
  );
}

/** Add a topic, pushed over Topics. */
export function ShellTopicAddView(p: TopicAddViewProps & ShellProps) {
  return (
    <AppShell current="people" balance={p.balance} workspace={p.workspace} onSelect={p.onSelect}>
      <TopicAddView {...p} />
    </AppShell>
  );
}

/** Emails per person, pushed over Topics. */
export function ShellLimitsView(p: LimitsViewProps & ShellProps) {
  return (
    <AppShell current="people" balance={p.balance} workspace={p.workspace} onSelect={p.onSelect}>
      <LimitsView {...p} />
    </AppShell>
  );
}

/** Your postal address, pushed from More. */
export function ShellPostalView(p: PostalViewProps & ShellProps) {
  return (
    <AppShell current="more" balance={p.balance} workspace={p.workspace} onSelect={p.onSelect}>
      <PostalView {...p} />
    </AppShell>
  );
}
