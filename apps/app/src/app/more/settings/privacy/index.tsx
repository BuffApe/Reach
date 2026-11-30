import { router } from 'expo-router';
import { PrivacyView } from '../../../../screens/PrivacyView.tsx';
import { usePrivacy } from '../../../../screens/privacy.ts';

/** Privacy (C-042): a copy of the workspace, finding who asked for theirs or to be forgotten, and every request. */
export default function Privacy() {
  const view = usePrivacy();
  return (
    <PrivacyView
      {...view}
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/more'))}
      onFind={() => router.push('/more/settings/privacy/find')}
    />
  );
}
