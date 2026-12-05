import { type Ctx, flushOrConflict } from '@buffcore/server';
import type { z } from 'zod';
import { ContactEntity } from './entity.ts';
import { type Caller, refuse } from './roles.ts';
import { providerOf } from './stripe.ts';
import type { returnStripe, stripeConnection, stripePayments } from './stripe-contract.ts';
import { type StripeConnection, StripeConnectionEntity } from './stripe-entity.ts';
import { makeState, stateHolds } from './stripe-state.ts';
import { AGAIN } from './vocabulary.ts';

/** Where Stripe sends her back to: her own screen for it, which asks `return_stripe` how it went. */
const BACK_PATH = '/people/import/stripe';

/** Her connection as the screen shows it: her account's name and when, never the token. */
export const viewOfConnection = (row: StripeConnection): z.infer<typeof stripeConnection> => ({
  account: row.name,
  connectedAt: row.connectedAt.toISOString(),
  readAt: row.readAt?.toISOString() ?? null,
});

/** The workspace's Stripe connection, if it has one. */
export const connectionOf = (ctx: Ctx, accountId: string) =>
  ctx.em.findOne(StripeConnectionEntity, { accountId });

/** The last payment as the page says it: never the payer's ID, which only the forget path reads. */
function lastOf(row: StripeConnection) {
  if (!row.lastPayment) return null;
  const { personId: _kept, ...shown } = row.lastPayment;
  return shown;
}

/** How her payments start flows (C-136): read, or refused; the last payment read, and when. */
const viewOfPayments = (row: StripeConnection): z.infer<typeof stripePayments> => ({
  state: row.paymentsRefused ? 'unreadable' : 'reading',
  last: lastOf(row),
  readAt: row.eventsReadAt?.toISOString() ?? null,
});

/** Where her Stripe account stands, and whether it can be connected here. */
export async function readStripe(ctx: Ctx, caller: Caller) {
  const row = await connectionOf(ctx, caller.accountId);
  return {
    available: providerOf(ctx) !== null,
    connection: row ? viewOfConnection(row) : null,
    payments: row ? viewOfPayments(row) : null,
  };
}

/** Start connecting: Stripe's own page to send her to. Already connected, or Stripe off here, changes nothing. */
export async function beginStripe(ctx: Ctx, caller: Caller) {
  if (await connectionOf(ctx, caller.accountId)) return { status: 'connected' as const };
  const provider = providerOf(ctx);
  if (!provider) return { status: 'unavailable' as const };
  const state = makeState(caller.accountId, caller.userId, new Date());
  const returnUrl = new URL(BACK_PATH, ctx.app.env.APE_APP_URL).href;
  const url = provider.authorizeUrl(ctx, { state, returnUrl });
  return url ? { status: 'started' as const, url } : { status: 'unavailable' as const };
}

/**
 * She is back from Stripe. Coming back twice, or once connected, changes nothing. A no, a state that is
 * not the one she was sent with (or is too old), a code Stripe refuses or Stripe not answering keeps
 * nothing. Only a connection keeps anything: her account's id and name, and its token, sealed.
 */
export async function returnFromStripe(
  ctx: Ctx,
  caller: Caller,
  body: z.infer<typeof returnStripe.body>,
) {
  const held = await connectionOf(ctx, caller.accountId);
  if (held) return { status: 'connected' as const, connection: viewOfConnection(held) };
  const none = (status: 'declined' | 'failed') => ({ status, connection: null });
  if (body.error) return none(body.error === 'access_denied' ? 'declined' : 'failed');
  const now = new Date();
  const provider = providerOf(ctx);
  if (!provider || !body.code || !body.state) return none('failed');
  if (!stateHolds(body.state, caller.accountId, caller.userId, now)) return none('failed');
  const account = await provider.exchange(ctx, body.code);
  if (!account) return none('failed');
  const row = ctx.em.create(StripeConnectionEntity, {
    accountId: caller.accountId,
    stripeAccountId: account.id,
    name: account.name,
    stripeToken: account.token,
    connectedAt: now,
    readAt: null,
  });
  await flushOrConflict(ctx.em, AGAIN);
  return { status: 'connected' as const, connection: viewOfConnection(row) };
}

/**
 * Disconnect: Reach's access is removed at Stripe first, then the token is deleted. If Stripe does not
 * answer nothing changes, so she is never told it is gone when it is not. People from Stripe stay.
 */
export async function stopStripe(ctx: Ctx, caller: Caller) {
  const row = await connectionOf(ctx, caller.accountId);
  const kept = await ctx.em.count(ContactEntity, {
    accountId: caller.accountId,
    originSource: 'stripe',
    mergedIntoId: null,
  });
  if (!row) return { status: 'disconnected' as const, account: null, kept };
  const provider = providerOf(ctx);
  const gone = provider
    ? await provider.revoke(ctx, { id: row.stripeAccountId, token: row.stripeToken })
    : false;
  if (!gone) return { status: 'failed' as const, account: row.name, kept };
  ctx.em.remove(row);
  await flushOrConflict(ctx.em, AGAIN);
  return { status: 'disconnected' as const, account: row.name, kept };
}

/** Her customers, read with the token she gave, and when it was read; refused when she has not connected or Stripe does not answer. */
export async function customersOf(ctx: Ctx, caller: Caller, max: number) {
  const row = await connectionOf(ctx, caller.accountId);
  if (!row) throw refuse(409, 'contacts.errors.stripeNotConnected');
  const provider = providerOf(ctx);
  if (!provider) throw refuse(409, 'contacts.errors.stripeOff');
  const customers = await provider.customers(ctx, row.stripeToken);
  if (!customers) throw refuse(409, 'contacts.errors.stripeFailed');
  if (customers.length > max) throw refuse(409, 'contacts.errors.stripeBig');
  row.readAt = new Date();
  return customers;
}
