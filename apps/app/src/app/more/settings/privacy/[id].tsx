import { router, useLocalSearchParams } from 'expo-router';
import { PrivacyPersonView } from '../../../../screens/PrivacyPersonView.tsx';
import { usePrivacyPerson } from '../../../../screens/privacy.ts';

/** One person (C-042): what Reach holds about them, forgetting them with the hold, and keeping them. */
export default function PrivacyPerson() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const view = usePrivacyPerson(id);
  return (
    <PrivacyPersonView
      {...view}
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/more/settings/privacy'))}
    />
  );
}
