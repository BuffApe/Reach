import { useLocalSearchParams } from 'expo-router';
import { PreferencesView } from '../../screens/PreferencesView.tsx';
import { PublicStateView } from '../../screens/PublicStateView.tsx';
import { usePreferences } from '../../screens/public-page.ts';

/**
 * Choose topics or stop everything (C-064): the page a business's own person opens from an email's
 * footer. No sign-in and none of the app's navigation; the token in the address is the whole key.
 */
export default function Preferences() {
  const { token } = useLocalSearchParams<{ token: string }>();
  const page = usePreferences(token ?? '');
  if (page.kind !== 'page') return <PublicStateView state={page.kind} onRetry={page.onRetry} />;
  return <PreferencesView {...page.view} />;
}
