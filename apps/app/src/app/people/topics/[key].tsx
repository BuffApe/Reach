import { router, useLocalSearchParams } from 'expo-router';
import { TopicView } from '../../../screens/TopicView.tsx';
import { useTopic } from '../../../screens/topic.ts';
import { useWorkspace } from '../../../screens/use-workspace.ts';

/**
 * One topic (C-059): who agreed, by name, with where each yes came from, and its words. The ask to
 * people who have not answered can't send yet, so it isn't offered until it can (`onAsk`). A Watcher
 * reads (C-125). Removing a topic she added goes back to Topics, where Undo brings it back.
 */
export default function Topic() {
  const { key } = useLocalSearchParams<{ key: string }>();
  const readOnly = useWorkspace().role === 'watcher';
  const view = useTopic(key, (name) =>
    router.replace(`/people/topics?removed=${key}&name=${encodeURIComponent(name)}`),
  );
  return (
    <TopicView
      {...view}
      readOnly={readOnly}
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/people/topics'))}
      onPerson={(id) => router.push(`/people/${id}`)}
    />
  );
}
