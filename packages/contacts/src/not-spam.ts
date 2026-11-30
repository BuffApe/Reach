import type { Ctx } from '@buffcore/server';
import { z } from 'zod';
import { normalizeEmail } from './address.ts';
import { AddressEntity } from './entity.ts';
import { upsertPerson } from './people.ts';
import { type Caller, refuse } from './roles.ts';
import type { isNotSpam, markNotSpam } from './spam-contract.ts';

/** Every row of the account that holds this email address, however it was written. */
const holding = (ctx: Ctx, accountId: string, address: string) =>
  ctx.em.find(AddressEntity, {
    accountId,
    channel: 'email',
    normalAddress: normalizeEmail(address).normal,
  });

/** Whether the team marked this address not spam: any contact's row for it says so. */
export async function notSpamAnswer(
  ctx: Ctx,
  caller: Caller,
  query: z.infer<typeof isNotSpam.query>,
) {
  const rows = await holding(ctx, caller.accountId, query.email);
  return { notSpam: rows.some((row) => row.notSpam) };
}

/**
 * Mark an address not spam (C-112). An address nobody holds yet becomes a contact first (consent
 * unknown, nothing asked of them), since the mark lives on the address; every row that holds it
 * takes the mark.
 */
export async function markAddress(
  ctx: Ctx,
  caller: Caller,
  body: z.infer<typeof markNotSpam.body>,
) {
  if (!z.email().safeParse(body.email).success) throw refuse(400, 'contacts.errors.badEmail');
  let rows = await holding(ctx, caller.accountId, body.email);
  if (rows.length === 0) {
    await upsertPerson(ctx, caller, {
      email: body.email,
      tags: [],
      origin: { source: 'signup', detail: ctx.t('contacts.not_spam.origin') },
    });
    rows = await holding(ctx, caller.accountId, body.email);
  }
  for (const row of rows) row.notSpam = true;
  await ctx.em.flush();
  return { notSpam: true as const };
}
