import { router, useLocalSearchParams } from 'expo-router';
import { useSize } from '../../../screens/size.tsx';
import { UpdateView } from '../../../screens/UpdateView.tsx';
import { useUpdate } from '../../../screens/update.ts';
import Send from './index.tsx';

/**
 * The AI's draft (C-013), a task: who gets it, when and from where, then the email. "Review before
 * sending" opens the card (C-014). On a tablet or computer it is a sheet over Reaches' top screen.
 */
export default function Update() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const size = useSize();
  const props = useUpdate(id, {
    onBack: () => (router.canGoBack() ? router.back() : router.replace('/reaches')),
    onWho: () => router.push(`/flows/send/${id}/people`),
    onReview: () => router.push(`/flows/send/${id}/card`),
  });
  return (
    <>
      {size === 'phone' ? null : <Send />}
      <UpdateView {...props} />
    </>
  );
}
