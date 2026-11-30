/** Her Stripe account's state mapped onto the Stripe page's props (C-110). */
import type { StripeStatus } from '../apps/app/src/screens/StripeView.tsx';
import { stripeReview } from './data/reviews.ts';
import type { Page } from './store.ts';
import type { StripeLink } from './stripe-store.ts';

/** What the page shows: just back from Stripe is "found", until the review opens. */
export function stripeStatus(s: StripeLink): StripeStatus {
  if (s.status === 'connected') return s.fresh ? 'found' : 'connected';
  return s.status === 'none' ? 'connect' : s.status;
}

/** How many people came in from Stripe: they stay when she disconnects. */
export const keptFromStripe = (page: Page): number =>
  page.people.imports.some((x) => x.source === 'stripe') ? stripeReview.people : 0;
