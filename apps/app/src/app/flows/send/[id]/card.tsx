import { router, useLocalSearchParams } from 'expo-router';
import { UpdateCardView } from '../../../../screens/UpdateCardView.tsx';
import { useUpdateCard } from '../../../../screens/update-card.ts';

/**
 * The update's card (C-014, C-015): the email as it will arrive, who it reaches, when, each check the gate runs and
 * what it costs, before she approves; "Send tomorrow" or "Send now" approves it, Undo takes it back until it goes.
 */
export default function UpdateCard() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const props = useUpdateCard(id, {
    onBack: () => (router.canGoBack() ? router.back() : router.replace(`/flows/send/${id}`)),
    onPeople: () => router.push(`/flows/send/${id}/people`),
    onAsk: () => router.push('/people/consent'),
    onPostal: () => router.push('/more/settings/postal-address'),
    onTopUp: () => router.push('/balance/add'),
    onResults: () => router.push(`/flows/send/${id}/results`),
    onPaused: (updateId) => router.push(`/flows/send/${updateId}/results`),
  });
  return <UpdateCardView {...props} />;
}
