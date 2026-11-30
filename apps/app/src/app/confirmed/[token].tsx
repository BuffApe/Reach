import { router, useLocalSearchParams } from 'expo-router';
import { ConfirmedView } from '../../screens/ConfirmedView.tsx';
import { PublicStateView } from '../../screens/PublicStateView.tsx';
import { useConfirmed } from '../../screens/public-page.ts';

/**
 * "You're confirmed" (C-064): where a person lands from a double opt-in email. No sign-in and none of
 * the app's navigation. Choosing what they hear about opens the page of the same link.
 */
export default function Confirmed() {
  const { token } = useLocalSearchParams<{ token: string }>();
  const page = useConfirmed(token ?? '', () => router.replace(`/u/${token}`));
  if (page.kind !== 'page') return <PublicStateView state={page.kind} onRetry={page.onRetry} />;
  return <ConfirmedView {...page.view} />;
}
