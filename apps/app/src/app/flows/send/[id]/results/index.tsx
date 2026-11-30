import { router, useLocalSearchParams } from 'expo-router';
import { threadPath } from '../../../../../screens/inbox-paths.ts';
import { UpdateResultsView } from '../../../../../screens/UpdateResultsView.tsx';
import { useUpdateResults } from '../../../../../screens/update-results.ts';

/**
 * The results of a sent update (C-016): delivered, opened, clicked, replies and bounced, each opening the people
 * behind it. When bounces or spam marks rise, sending is paused, and this says why and lets her resume.
 */
export default function UpdateResults() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const props = useUpdateResults(id, {
    onBack: () => (router.canGoBack() ? router.back() : router.replace(`/flows/send/${id}/card`)),
    onList: (kind) => router.push(`/flows/send/${id}/results/${kind}`),
    onReply: (thread) => router.push(threadPath(thread, 'for-me')),
  });
  return <UpdateResultsView {...props} />;
}
