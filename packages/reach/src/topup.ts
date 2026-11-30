import {
  // BuffCore's call to another package's action by key. Not a React hook, whatever its name says.
  useAction as askPackage,
  type Ctx,
  notFound,
} from '@buffcore/server';
import { z } from 'zod';
import { TOPUP_LINE_TYPE, TOPUP_REFERENCE } from './balance-words.ts';
import { balanceOf, credit, ensureLedger } from './ledger.ts';

/** What `topup` answers to `topup.create_checkout`: a checkout and where to pay, or that it is off. */
const created = z.discriminatedUnion('status', [
  z.object({
    status: z.literal('created'),
    checkout: z.object({ id: z.string() }),
    url: z.string(),
  }),
  z.object({ status: z.literal('unavailable') }),
]);

/** What `topup` answers to `topup.check_checkout`: the checkout as the provider says it stands. */
const checked = z.object({
  checkout: z.object({
    id: z.string(),
    status: z.enum(['open', 'paid', 'failed']),
    amountCents: z.number().int(),
    reference: z.string(),
  }),
});

/** A paid line as `payments` reports it (its `payments.line_paid` event): what the balance reads of it. */
export interface PaidLine {
  lineId: string;
  lineType: string;
  /** In cents, without tax: what the plan's price earned. */
  amount: number;
  currency: string;
}

/**
 * Add the money a paid top-up line earned, once: the line's id is the entry's reference, so the same
 * line, told again, finds it already there. Only a `topup` line in US dollars adds money; a line of
 * any other kind, or of no money, is left alone. Answers whether it added.
 */
export async function creditPaidLine(
  ctx: Ctx,
  accountId: string,
  line: PaidLine,
): Promise<'credited' | 'ignored'> {
  if (line.lineType !== TOPUP_LINE_TYPE || line.currency !== 'usd' || line.amount <= 0) {
    return 'ignored';
  }
  await credit(ctx, accountId, 'topup', line.amount, `line:${line.lineId}`);
  return 'credited';
}

/**
 * Start adding money: ask `topup` for a checkout and hand back where the person pays. With no
 * `topup` (or with it off) there is nowhere to pay, so nothing is started and nothing charged.
 */
export async function startTopup(ctx: Ctx, amountCents: number, returnPath: string) {
  const answer = await askPackage(ctx, 'topup.create_checkout', {
    body: { amountCents, reference: TOPUP_REFERENCE, returnPath },
  });
  const made = 'done' in answer ? created.safeParse(answer.done) : null;
  if (!made?.success || made.data.status === 'unavailable')
    return { status: 'unavailable' as const };
  return { status: 'started' as const, topupId: made.data.checkout.id, url: made.data.url };
}

/**
 * Ask how a top-up went. Once the provider says it is paid the money is added, once: the checkout's
 * id is the entry's reference, so a second ask finds it already there. A checkout that is not one of
 * hers, or not a top-up, is not found. With no `topup` it is still open, so nothing is added.
 */
export async function confirmTopup(ctx: Ctx, accountId: string, checkoutId: string) {
  await ensureLedger(ctx, accountId);
  const answer = await askPackage(ctx, 'topup.check_checkout', {
    params: { id: checkoutId },
    body: {},
  });
  const read = 'done' in answer ? checked.safeParse(answer.done) : null;
  if (!read?.success)
    return {
      status: 'open' as const,
      addedCents: 0,
      balanceCents: await balanceOf(ctx, accountId),
    };
  const { checkout } = read.data;
  if (checkout.reference !== TOPUP_REFERENCE) throw notFound();
  if (checkout.status === 'paid') {
    await credit(ctx, accountId, 'topup', checkout.amountCents, checkout.id);
  }
  return {
    status: checkout.status,
    addedCents: checkout.status === 'paid' ? checkout.amountCents : 0,
    balanceCents: await balanceOf(ctx, accountId),
  };
}
