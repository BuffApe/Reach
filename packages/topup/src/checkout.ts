import { uuidv7 } from '@buffcore/db';
import { type Ctx, flushOrConflict, notFound } from '@buffcore/server';
import { CheckoutEntity, toCheckout } from './entity.ts';
import { activeProvider, providerOf } from './provider.ts';
import type { Status } from './vocabulary.ts';

/** A checkout of this account, or 404: one account never reads another's. */
export async function checkoutOf(ctx: Ctx, accountId: string, id: string) {
  const row = await ctx.em.findOne(CheckoutEntity, { id, accountId });
  if (!row) throw notFound();
  return row;
}

/**
 * Where the provider sends the person back: a path in the app (the app's own address is the
 * environment's), with the checkout's id on it so the screen can ask how it went. Null when the path
 * would lead anywhere but the app.
 */
function backTo(
  ctx: Ctx,
  path: string,
  id: string,
): { returnUrl: string; cancelUrl: string } | null {
  const app = new URL(ctx.app.env.APE_APP_URL);
  const back = new URL(path, app);
  if (back.origin !== app.origin) return null;
  back.searchParams.set('checkout', id);
  const cancel = new URL(back);
  cancel.searchParams.set('canceled', '1');
  return { returnUrl: back.href, cancelUrl: cancel.href };
}

/**
 * Open a checkout for an amount, for what the asking package calls `reference`. Answers the
 * checkout and the provider's page to pay on, or `unavailable` (nothing opened, nothing charged)
 * when no provider takes payments here or the provider refused.
 */
export async function createCheckout(
  ctx: Ctx,
  accountId: string,
  input: { amountCents: number; reference: string; returnPath: string },
) {
  const provider = activeProvider(ctx);
  const id = uuidv7();
  const back = backTo(ctx, input.returnPath, id);
  if (!provider || !back) return { status: 'unavailable' as const };
  const started = await provider.start(ctx, {
    id,
    amountCents: input.amountCents,
    name: ctx.t('topup.checkout.name'),
    ...back,
  });
  if (!started) return { status: 'unavailable' as const };
  const row = ctx.em.create(CheckoutEntity, {
    id,
    accountId,
    amountCents: input.amountCents,
    reference: input.reference,
    provider: provider.kind,
    providerId: started.providerId,
    status: 'open',
    settledAt: null,
  });
  await flushOrConflict(ctx.em);
  return { status: 'created' as const, checkout: toCheckout(row), url: started.url };
}

/** Ask the provider how an open checkout stands, and keep what it says once it is settled. */
export async function refresh(ctx: Ctx, accountId: string, id: string) {
  const row = await checkoutOf(ctx, accountId, id);
  if (row.status !== 'open' || !row.providerId) return row;
  const provider = providerOf(ctx, row.provider);
  if (!provider) return row;
  await settle(ctx, row, await provider.result(ctx, row.providerId));
  return row;
}

async function settle(ctx: Ctx, row: { status: Status; settledAt?: Date | null }, status: Status) {
  if (status === 'open') return;
  row.status = status;
  row.settledAt = new Date();
  await flushOrConflict(ctx.em);
}

/**
 * Decide how a simulated payment went, before it is asked about. Only the simulator's own open
 * checkouts can be told: a real provider's is never changed from here, and a settled one stays.
 */
export async function simulate(ctx: Ctx, accountId: string, id: string, outcome: Status) {
  const row = await checkoutOf(ctx, accountId, id);
  const simulated = row.provider === 'simulator' && row.status === 'open' && outcome !== 'open';
  if (simulated) await settle(ctx, row, outcome);
  return { simulated, row };
}
