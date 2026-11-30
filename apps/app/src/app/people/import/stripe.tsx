import { router } from 'expo-router';
import { StripeView } from '../../../screens/StripeView.tsx';
import { useStripeImport } from '../../../screens/stripe-import.ts';

/**
 * Her own Stripe account (C-010, C-110): connect on Stripe's page, come back with the customers found,
 * then the same review as a spreadsheet's. Connected, she reads again or disconnects. Back goes to
 * where her people are now.
 */
export default function Stripe() {
  const stripe = useStripeImport((id) => router.push(`/people/import/${id}`));
  return (
    <StripeView
      {...stripe}
      onBack={() => router.replace('/people/import')}
      onClose={() => router.replace('/people')}
    />
  );
}
