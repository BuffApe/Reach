import { router } from 'expo-router';
import { ConsentView } from '../../screens/ConsentView.tsx';
import { useConsent } from '../../screens/consent.ts';

/**
 * Who agreed (C-007), over the list on a phone and beside it on a tablet: counts by channel and
 * answer. The ask to people who haven't answered can't send yet, so it isn't offered (no button
 * leads to "That one comes next"); it comes back with `onAsk` once it can.
 */
export default function Consent() {
  const view = useConsent();
  return (
    <ConsentView
      {...view}
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/people'))}
      onDomain={() => router.push('/setup/domain')}
    />
  );
}
