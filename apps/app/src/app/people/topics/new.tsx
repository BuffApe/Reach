import { Redirect, router } from 'expo-router';
import { TopicAddView } from '../../../screens/TopicAddView.tsx';
import { useAddTopic } from '../../../screens/topics.ts';
import { useWorkspace } from '../../../screens/use-workspace.ts';

/**
 * Add a topic (C-059): a name in her words and one line for her people. It opens once it is added.
 * A Watcher adds none (C-125): the address goes back to Topics.
 */
export default function TopicNew() {
  return useWorkspace().role === 'watcher' ? <Redirect href="/people/topics" /> : <TopicNewFor />;
}

function TopicNewFor() {
  const view = useAddTopic((key) => router.replace(`/people/topics/${key}`));
  return (
    <TopicAddView
      {...view}
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/people/topics'))}
    />
  );
}
