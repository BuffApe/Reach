import type { Ctx } from '@buffcore/server';
import type { Normalized } from './address.ts';
import { AddressEntity, type Contact, TagEntity } from './entity.ts';

/**
 * Give a person the addresses they do not hold yet. A person holds an address once, however it is
 * written, and the first of each channel is their primary, the one updates go to.
 */
export async function ensureAddresses(ctx: Ctx, contact: Contact, given: readonly Normalized[]) {
  const held = [...(await ctx.em.find(AddressEntity, { contactId: contact.id }))];
  for (const address of given) {
    if (
      held.some((row) => row.channel === address.channel && row.normalAddress === address.normal)
    ) {
      continue;
    }
    held.push(
      ctx.em.create(AddressEntity, {
        accountId: contact.accountId,
        contactId: contact.id,
        channel: address.channel,
        addressText: address.text,
        normalAddress: address.normal,
        isPrimary: !held.some((row) => row.channel === address.channel && row.isPrimary),
        createdAt: new Date(),
      }),
    );
  }
}

/** Give a person the tags they do not have yet. */
export async function ensureTags(ctx: Ctx, contact: Contact, tags: readonly string[]) {
  const held = new Set(
    (await ctx.em.find(TagEntity, { contactId: contact.id })).map((row) => row.tag),
  );
  for (const tag of new Set(tags)) {
    if (held.has(tag)) continue;
    ctx.em.create(TagEntity, {
      accountId: contact.accountId,
      contactId: contact.id,
      tag,
      createdAt: new Date(),
    });
  }
}
