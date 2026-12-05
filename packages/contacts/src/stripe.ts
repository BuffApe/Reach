import { type Ctx, settingsOf } from '@buffcore/server';
import { liveProvider } from './stripe-live.ts';
import type { StripeNumbers } from './stripe-revenue.ts';
import { simulator } from './stripe-simulator.ts';

/** A customer as Stripe knows them: what we read, and nothing about payments. */
export interface StripeCustomer {
  /** Stripe's own id for them. */
  id: string;
  name: string;
  /** Stripe may have no email for a customer: they cannot be brought in. */
  email: string | null;
}

/** Her Stripe account, as Stripe answers once she has chosen it: its id and name, and the token that reads it. */
export interface StripeAccount {
  id: string;
  name: string;
  /** Never shown, logged or exported: it is kept sealed, and only `customers` and `revoke` see it. */
  token: string;
}

/**
 * Stripe behind these lines (C-110): the page she is sent to, what comes back from it, her customers,
 * and taking Reach's access away. The simulator is one more provider behind the same four calls.
 */
export interface StripeProvider {
  kind: 'simulator' | 'stripe';
  /** Stripe's own page to send her to, or null when it cannot be made. */
  authorizeUrl(ctx: Ctx, input: { state: string; returnUrl: string }): string | null;
  /** Trade the code Stripe sent her back with for her account; null when Stripe refused it. */
  exchange(ctx: Ctx, code: string): Promise<StripeAccount | null>;
  /** This UTC month's paying customers and net USD revenue; null when Stripe did not answer. */
  numbers(ctx: Ctx, token: string, month: string): Promise<StripeNumbers | null>;
  /**
   * Her customers, page by page, names and emails only. It stops after one more than the limit
   * (the caller refuses a list that long), and answers null when Stripe did not answer.
   */
  customers(ctx: Ctx, token: string): Promise<StripeCustomer[] | null>;
  /** Remove Reach's access at Stripe. True when it is gone, including when it already was. */
  revoke(ctx: Ctx, account: { id: string; token: string }): Promise<boolean>;
  /**
   * Read one page of her account with the token (C-136): a GET on Stripe's API at `path` (`/v1/events?…`),
   * nothing else. Answers Stripe's status and body, or null when Stripe did not answer.
   */
  read(ctx: Ctx, token: string, path: string): Promise<StripeAnswer | null>;
}

/** What Stripe answered a read: its status and its JSON body (empty when it sent none). */
export interface StripeAnswer {
  status: number;
  body: Record<string, unknown>;
}

/** What the product sets for Stripe: the client id and secret of Reach's own Stripe account (Connect). */
export interface StripeSettings {
  clientId: string;
  secret: string;
}

/** The environments that may use the simulator: never one a customer reaches. */
const SIMULATED = ['development', 'test'];

/**
 * Who talks to Stripe here: Stripe itself where the product has set Reach's client id and secret (a
 * test-mode account in development; live mode only in production, which the provider checks), the
 * simulator in development and tests when it has not, and no one anywhere else, so connecting is off.
 */
export function providerOf(ctx: Ctx): StripeProvider | null {
  const { stripe } = settingsOf<{ stripe: StripeSettings }>(ctx.app, 'contacts');
  if (stripe.clientId && stripe.secret) return liveProvider(stripe);
  return SIMULATED.includes(ctx.app.env.APE_ENV) ? simulator : null;
}
