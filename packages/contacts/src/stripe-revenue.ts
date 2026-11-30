import type { Ctx } from '@buffcore/server';

type Json = Record<string, unknown>;
type Read = (
  ctx: Ctx,
  request: { url: string; key: string },
) => Promise<{ status: number; body: Json } | null>;

export interface StripeNumbers {
  paying: number;
  revenueCents: number;
}

/** Net captured USD charges created this UTC month, and distinct Stripe customers who paid. */
export async function monthlyRevenue(
  ctx: Ctx,
  token: string,
  month: string,
  read: Read,
): Promise<StripeNumbers | null> {
  const start = new Date(`${month}-01T00:00:00Z`);
  const end = new Date(start);
  end.setUTCMonth(start.getUTCMonth() + 1);
  const url = new URL('https://api.stripe.com/v1/charges');
  url.searchParams.set('created[gte]', String(start.getTime() / 1000));
  url.searchParams.set('created[lt]', String(end.getTime() / 1000));
  url.searchParams.set('limit', '100');

  const customers = new Set<string>();
  let revenueCents = 0;
  for (;;) {
    const answer = await read(ctx, { url: url.href, key: token });
    if (answer?.status !== 200 || !Array.isArray(answer.body.data)) return null;
    for (const charge of answer.body.data as Json[]) {
      if (charge?.status !== 'succeeded' || charge.paid !== true) continue;
      const { amount_captured: captured, amount_refunded: refunded } = charge;
      if (typeof captured !== 'number' || typeof refunded !== 'number') return null;
      const net = captured - refunded;
      if (net <= 0) continue;
      if (charge.currency !== 'usd') return null;
      revenueCents += net;
      if (typeof charge.customer === 'string') customers.add(charge.customer);
    }
    if (answer.body.has_more !== true) return { paying: customers.size, revenueCents };
    const cursor = (answer.body.data.at(-1) as Json | undefined)?.id;
    if (typeof cursor !== 'string' || cursor === url.searchParams.get('starting_after'))
      return null;
    url.searchParams.set('starting_after', cursor);
  }
}
