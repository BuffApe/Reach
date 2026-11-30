import { router } from 'expo-router';
import { PrivacyFindView } from '../../../../screens/PrivacyFindView.tsx';
import { usePrivacyFind } from '../../../../screens/privacy.ts';

/** Find the person (C-042): by a name or an address; the one found opens what Reach holds about them. */
export default function PrivacyFind() {
  const view = usePrivacyFind();
  return (
    <PrivacyFindView
      {...view}
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/more/settings/privacy'))}
      onPick={(id) => router.push(`/more/settings/privacy/${id}`)}
    />
  );
}
