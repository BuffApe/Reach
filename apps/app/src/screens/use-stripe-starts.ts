import { useShell } from '@buffcore/app-shell';
import { useRoute } from '@buffcore/sdk/react';
import { getStripe } from 'contacts-extension/contract';
import { router } from 'expo-router';
import type { StartsInput, StripeState } from './flow-starts.ts';

/**
 * Where Stripe stands for a flow's starts (C-136): reading payments, connected but refused, or not
 * connected; and the way to its page, to connect it.
 */
export function useStripeStarts(): Omit<StartsInput, 'events'> {
  const { api } = useShell();
  const payments = useRoute(api, getStripe, {}).data?.payments;
  const stripe: StripeState = !payments
    ? 'off'
    : payments.state === 'unreadable'
      ? 'unreadable'
      : 'on';
  return { stripe, onConnectStripe: () => router.push('/people/import/stripe') };
}
