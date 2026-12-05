import { onDeleteSubject, type SubjectDeletion } from '@buffcore/modules/privacy';
import type { Ctx, PrivacyDeletion } from '@buffcore/server';
import {
  AddressEntity,
  ConsentEntity,
  ContactEntity,
  EventEntity,
  ImportRowEntity,
  MergeEntity,
  TagEntity,
} from './entity.ts';
import { KeptEntity } from './forget-entity.ts';
import { codeOf } from './kept.ts';
import { PreferenceTokenEntity } from './link-entity.ts';
import { StripeConnectionEntity } from './stripe-entity.ts';

/** The subject type Reach forgets: a contact, whatever addresses they held. */
export const SUBJECT = 'contact';

/**
 * Every record that is this person: theirs, and any that was merged into it, however long the chain.
 * Other packages keep rows under a record that was merged away, so a forget asks each package about
 * every one of them, the merged-away records first.
 */
export async function recordsOf(ctx: Ctx, accountId: string, id: string) {
  const ids = [id];
  for (let next = [id]; next.length > 0; ) {
    const merged = await ctx.em.find(ContactEntity, { accountId, mergedIntoId: { $in: next } });
    next = merged.map((row) => row.id).filter((one) => !ids.includes(one));
    ids.push(...next);
  }
  return ids.reverse();
}

/**
 * The Stripe page's last payment says who paid (C-136): when it was this person, it is cleared, so
 * their name goes with them. One kept before it carried the payer's ID is matched by their name or address.
 */
async function forgetLastPayment(
  ctx: Ctx,
  accountId: string,
  ids: readonly string[],
  said: readonly string[],
) {
  const row = await ctx.em.findOne(StripeConnectionEntity, { accountId });
  const last = row?.lastPayment;
  if (!row || !last) return;
  const theirs = last.personId
    ? ids.includes(last.personId)
    : Boolean(last.who) && said.includes(last.who);
  if (!theirs) return;
  row.lastPayment = null;
  await ctx.em.flush();
}

/**
 * What a forget takes of a person (C-042): their records, addresses, tags, consent history, the
 * rows of the files and events that named them, their links and the merges that joined records. Of
 * each address it keeps only a one-way code, so no import, form or event brings them back and nothing
 * is ever sent to it. The counts, with no name, go on the request as its proof.
 */
export async function forgetContact(
  ctx: Ctx,
  { type, id, accountId }: SubjectDeletion,
): Promise<PrivacyDeletion & { removed?: Record<string, number> }> {
  if (type !== SUBJECT) return {};
  const ids = [id];
  const [contacts, addresses] = await Promise.all([
    ctx.em.find(ContactEntity, { accountId, id: { $in: ids } }),
    ctx.em.find(AddressEntity, { accountId, contactId: { $in: ids } }),
  ]);
  const [tags, consent] = await Promise.all([
    ctx.em.count(TagEntity, { accountId, contactId: { $in: ids } }),
    ctx.em.count(ConsentEntity, { accountId, contactId: { $in: ids } }),
  ]);
  const have = new Set((await ctx.em.find(KeptEntity, { accountId })).map((row) => row.code));
  const now = new Date();
  for (const address of addresses) {
    const code = codeOf(accountId, { channel: address.channel, normal: address.normalAddress });
    if (have.has(code)) continue;
    have.add(code);
    ctx.em.create(KeptEntity, { accountId, code, keptAt: now });
  }
  await ctx.em.flush();
  const where = { accountId, contactId: { $in: ids } };
  await ctx.em.nativeDelete(PreferenceTokenEntity, where);
  await ctx.em.nativeDelete(EventEntity, where);
  await ctx.em.nativeDelete(ImportRowEntity, where);
  await ctx.em.nativeDelete(ConsentEntity, where);
  await ctx.em.nativeDelete(TagEntity, where);
  await ctx.em.nativeDelete(AddressEntity, where);
  await ctx.em.nativeDelete(MergeEntity, {
    accountId,
    $or: [{ keptId: { $in: ids } }, { mergedId: { $in: ids } }],
  });
  await ctx.em.nativeDelete(ContactEntity, { accountId, id: { $in: ids } });
  await forgetLastPayment(ctx, accountId, ids, [
    ...contacts.map((row) => row.fullName),
    ...addresses.flatMap((row) => [row.addressText, row.normalAddress]),
  ]);
  return {
    removed: {
      addresses: addresses.length,
      tags,
      origin: contacts.filter((row) => row.originDetail || row.originSource).length,
      consent,
      suggestions: contacts.filter((row) => row.suggestedKind).length,
    },
  };
}

export const forgetting = onDeleteSubject.add(forgetContact);
