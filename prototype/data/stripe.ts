// Her Stripe account as Reach keeps it (C-110), one row per workspace: its id and name at Stripe,
// when it was connected and last read, and the last event read from it and when (C-136), so each
// event is read once. The key Reach holds for it stays on the server, sealed, and is never in the
// prototype, a screen or an export. Sample data, made up.
import { STRIPE_ON } from './roster.ts';
import { lastPayment } from './start-flows.ts';

export interface StripeConnection {
  id: string;
  /** Stripe's own id for her account (made up here). */
  account: string;
  /** Her account's name at Stripe, as the connected state shows it. */
  name: string;
  connectedAt: string;
  readAt: string;
  /** The last event Reach read from her account (C-136): Stripe's own id, test mode here. */
  lastEvent: string;
  /** When it was read. */
  lastEventAt: string;
}

export const stripeConnections: readonly StripeConnection[] = [
  {
    id: 'stripe-lumen',
    account: 'acct_sample_lumen_notes',
    name: 'Lumen Notes',
    connectedAt: STRIPE_ON,
    readAt: STRIPE_ON,
    lastEvent: lastPayment.id,
    lastEventAt: lastPayment.at,
  },
];

export const stripeAccount = stripeConnections[0] as StripeConnection;
