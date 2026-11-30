import { router, useLocalSearchParams } from 'expo-router';
import { TopicsView } from '../../../screens/TopicsView.tsx';
import { useTopics } from '../../../screens/topics.ts';
import { useWorkspace } from '../../../screens/use-workspace.ts';

/**
 * Topics (C-059): what people can agree to hear about and how many agreed to each, by email. A topic
 * she just removed is named in the address, so Undo brings it back as it was. The limit on emails a
 * person gets and the page her people see are their own changes, so they are not here yet. A Watcher
 * reads (C-125): no Add a topic.
 */
export default function Topics() {
  const { removed, name } = useLocalSearchParams<{ removed?: string; name?: string }>();
  const readOnly = useWorkspace().role === 'watcher';
  const view = useTopics(removed && name ? { key: removed, name } : undefined, () =>
    router.replace('/people/topics'),
  );
  return (
    <TopicsView
      {...view}
      readOnly={readOnly}
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/people'))}
      onAdd={() => router.push('/people/topics/new')}
      onOpen={(key) => router.push(`/people/topics/${key}`)}
    />
  );
}
